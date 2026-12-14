import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { relayConfigDirectory } from "./relay-config.mjs";

// macOS: the relay is offered to every browser through the system proxy
// settings (an automatic proxy configuration URL on each network service), so
// Safari, Chrome, Edge, Firefox, Zen, Arc... all use it for roblox.com and
// rbxcdn.com and connect directly everywhere else. Changing these settings with
// networksetup does not need an administrator password for an admin account.
export const name = "macOS";
export const pacUrl = "http://127.0.0.1:1081/roblox.pac";
const robloxUrl = "https://www.roblox.com/";
const appDirectory = fileURLToPath(new URL(".", import.meta.url));
const proxyStatePath = join(relayConfigDirectory, "system-proxy.json");
const backgroundPath = join(relayConfigDirectory, "background.json");
const runtime = join(relayConfigDirectory, "Background");
const agentLabel = "local.roblox-web-relay.background";
const agentPath = join(homedir(), "Library", "LaunchAgents", agentLabel + ".plist");
const runFile = promisify(execFile);
let say = console.log;

export function configure(options) {
  say = options.say;
}

// ---------- system proxy ----------
async function networksetup(...args) {
  let stdout;
  try {
    ({ stdout } = await runFile("/usr/sbin/networksetup", args, { timeout: 15000 }));
  } catch (error) {
    throw new Error("networksetup " + args[0] + " thất bại: " + (error.stdout || error.stderr || error.message).trim());
  }
  // networksetup reports some failures on stdout with exit code 0.
  if (/^\*\* Error/m.test(stdout)) throw new Error("networksetup " + args[0] + ": " + stdout.trim());
  return stdout;
}

// "An asterisk (*) denotes that a network service is disabled." comes first.
export function parseServices(text) {
  return text.split("\n").slice(1).map(line => line.trim()).filter(line => line && !line.startsWith("*"));
}

export function parseAutoProxy(text) {
  const url = /^URL: (.*)$/m.exec(text)?.[1]?.trim();
  return { url: !url || url === "(null)" ? null : url, enabled: /^Enabled: Yes$/m.test(text) };
}

export function parseEnabled(text) {
  return /^Enabled: Yes$/m.test(text);
}

async function readService(service) {
  try {
    const [auto, web, secure, socks] = await Promise.all([
      networksetup("-getautoproxyurl", service),
      networksetup("-getwebproxy", service),
      networksetup("-getsecurewebproxy", service),
      networksetup("-getsocksfirewallproxy", service)
    ]);
    return { auto: parseAutoProxy(auto), other: [web, secure, socks].some(parseEnabled) };
  } catch {
    return null; // a service networksetup cannot read (some VPNs) has no proxy settings to change
  }
}

// Throws when a service already uses another proxy: the relay would replace it.
export function conflictMessage(service, info) {
  if (info.auto.enabled && info.auto.url !== pacUrl) {
    return `Mạng "${service}" đang dùng tệp cấu hình proxy khác (${info.auto.url}). Tắt nó trong Cài đặt hệ thống → Mạng → ${service} → Chi tiết → Proxy rồi thử lại.`;
  }
  if (info.other) {
    return `Mạng "${service}" đang dùng một máy chủ proxy khác. Tắt nó trong Cài đặt hệ thống → Mạng → ${service} → Chi tiết → Proxy rồi thử lại.`;
  }
  return null;
}

function readProxyState() {
  try {
    return JSON.parse(readFileSync(proxyStatePath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

function writeProxyState(state) {
  mkdirSync(relayConfigDirectory, { recursive: true, mode: 0o700 });
  const temporary = proxyStatePath + "." + randomBytes(6).toString("hex") + ".tmp";
  writeFileSync(temporary, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
  renameSync(temporary, proxyStatePath);
}

async function readServices() {
  const services = parseServices(await networksetup("-listallnetworkservices"));
  const entries = await Promise.all(services.map(async service => [service, await readService(service)]));
  return entries.filter(([, info]) => info);
}

async function checkProxyAvailable() {
  for (const [service, info] of await readServices()) {
    const conflict = conflictMessage(service, info);
    if (conflict) throw new Error(conflict);
  }
}

// Points every network service at the relay's PAC file. The previous setting of
// each service is saved first, so restoreProxy can put it back even after a crash.
async function applyProxy(owner) {
  const entries = await readServices();
  if (!entries.length) throw new Error("Không tìm thấy kết nối mạng nào để đặt proxy.");
  for (const [service, info] of entries) {
    const conflict = conflictMessage(service, info);
    if (conflict) throw new Error(conflict);
  }
  const state = readProxyState() ?? { owner, services: {} };
  state.owner = owner;
  for (const [service, info] of entries) {
    state.services[service] ??= info.auto;
  }
  writeProxyState(state);
  try {
    for (const [service, info] of entries) {
      if (!info.auto.enabled || info.auto.url !== pacUrl) await networksetup("-setautoproxyurl", service, pacUrl);
    }
  } catch (error) {
    await restoreProxy().catch(() => {});
    throw error;
  }
}

async function restoreProxy() {
  const state = readProxyState();
  if (!state) return;
  const failed = [];
  for (const [service, previous] of Object.entries(state.services ?? {})) {
    try {
      if (previous.enabled && previous.url && previous.url !== pacUrl) {
        await networksetup("-setautoproxyurl", service, previous.url);
      } else {
        const current = parseAutoProxy(await networksetup("-getautoproxyurl", service));
        // Leave the service alone if someone pointed it elsewhere since.
        if (current.enabled && current.url === pacUrl) await networksetup("-setautoproxystate", service, "off");
      }
    } catch (error) {
      if ((await networksetup("-listallnetworkservices").catch(() => "")).split("\n").some(line => line.trim().replace(/^\*/, "") === service)) {
        failed.push(service + ": " + error.message);
      }
    }
  }
  if (failed.length) throw new Error("Không khôi phục được proxy cho " + failed.join("; "));
  rmSync(proxyStatePath, { force: true });
}

async function relayAnswers(id) {
  try {
    const response = await fetch(pacUrl, { signal: AbortSignal.timeout(1000) });
    await response.arrayBuffer();
    return response.ok && (id === undefined || response.headers.get("x-roblox-relay-instance") === id);
  } catch {
    return false;
  }
}

export async function startSession() {
  await applyProxy("session");
}

export async function endSession() {
  if (readProxyState()?.owner === "session") await restoreProxy();
}

export async function endStaleSession() {
  if (readProxyState()?.owner !== "session") return;
  // Another copy of the app may be running a session right now.
  if (await relayAnswers()) throw new Error("Một phiên relay khác đang chạy (cổng 1081). Đóng nó rồi thử lại.");
  say("Đang khôi phục cài đặt proxy từ phiên trước chưa kết thúc.");
  await restoreProxy();
}

// ---------- always on (LaunchAgent) ----------
export function readBackground() {
  try {
    return JSON.parse(readFileSync(backgroundPath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

function xml(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function agentPlist(nodePath, id) {
  const args = [nodePath, join(runtime, "bridge.mjs"), "--background", id];
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${agentLabel}</string>
  <key>ProgramArguments</key>
  <array>
${args.map(arg => "    <string>" + xml(arg) + "</string>").join("\n")}
  </array>
  <key>WorkingDirectory</key>
  <string>${xml(runtime)}</string>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <dict>
    <key>SuccessfulExit</key>
    <false/>
  </dict>
  <key>ThrottleInterval</key>
  <integer>10</integer>
  <key>StandardOutPath</key>
  <string>${xml(join(runtime, "relay.log"))}</string>
  <key>StandardErrorPath</key>
  <string>${xml(join(runtime, "relay.log"))}</string>
</dict>
</plist>
`;
}

async function launchctl(...args) {
  return runFile("/bin/launchctl", args, { timeout: 15000 });
}

const domain = () => "gui/" + process.getuid();

async function waitForRelay(id) {
  // launchd waits up to ThrottleInterval (10 s) before starting a relay that just ended.
  for (let attempt = 0; attempt < 60; attempt++) {
    if (await relayAnswers(id)) return;
    await delay(250);
  }
  throw new Error("Relay chạy nền không khởi động được. Đóng phiên relay khác đang dùng cổng 1081 rồi thử lại.");
}

export async function enableBackground(nodePath) {
  await endStaleSession();
  await checkProxyAvailable();
  let state = readBackground();
  if (!state) {
    state = { id: randomBytes(16).toString("hex"), node: nodePath };
  }
  // The background relay runs from its own copy, so it keeps working if the
  // downloaded folder is moved or deleted.
  rmSync(runtime, { recursive: true, force: true });
  mkdirSync(join(runtime, "node_modules"), { recursive: true });
  for (const file of ["bridge.mjs", "hosts.mjs", "relay-config.mjs"]) cpSync(join(appDirectory, file), join(runtime, file));
  cpSync(join(appDirectory, "node_modules", "ws"), join(runtime, "node_modules", "ws"), { recursive: true });
  const temporary = backgroundPath + ".tmp";
  writeFileSync(temporary, JSON.stringify(state) + "\n", { mode: 0o600 });
  renameSync(temporary, backgroundPath);
  try {
    mkdirSync(join(homedir(), "Library", "LaunchAgents"), { recursive: true });
    writeFileSync(agentPath, agentPlist(state.node, state.id));
    await launchctl("bootout", domain() + "/" + agentLabel).catch(() => {});
    await launchctl("bootstrap", domain(), agentPath);
    await waitForRelay(state.id);
    await applyProxy("background");
  } catch (error) {
    await disableBackground().catch(() => {});
    throw error;
  }
  say("Đã bật relay chạy nền (LaunchAgent " + agentLabel + ") và proxy hệ thống.");
}

export async function disableBackground() {
  if (readProxyState()?.owner === "background") await restoreProxy();
  rmSync(backgroundPath, { force: true });
  await launchctl("bootout", domain() + "/" + agentLabel).catch(() => {});
  rmSync(agentPath, { force: true });
}

export async function ensureBackground() {
  const state = readBackground();
  if (!state) throw new Error("Chế độ Luôn bật chưa được bật.");
  if (!(await relayAnswers(state.id))) {
    say("Đang khởi động lại relay chạy nền...");
    if (!existsSync(agentPath)) writeFileSync(agentPath, agentPlist(state.node, state.id));
    await launchctl("kickstart", "-k", domain() + "/" + agentLabel)
      .catch(() => launchctl("bootstrap", domain(), agentPath));
    await waitForRelay(state.id);
  }
  // Also covers a network service added since (a new adapter or VPN).
  await applyProxy("background");
}

// ---------- browsers ----------
// Chromium browsers accept --accept-lang, which puts English first for Roblox.
const chromiumBundles = new Set([
  "com.google.Chrome", "com.google.Chrome.beta", "com.google.Chrome.dev", "com.google.Chrome.canary",
  "com.microsoft.edgemac", "com.microsoft.edgemac.Beta", "com.microsoft.edgemac.Dev",
  "com.brave.Browser", "com.vivaldi.Vivaldi", "com.coccoc.Coccoc", "org.chromium.Chromium",
  "company.thebrowser.Browser", "com.operasoftware.Opera", "com.operasoftware.OperaGX"
]);

async function bundleId(app) {
  try {
    const { stdout } = await runFile("/usr/bin/plutil", ["-extract", "CFBundleIdentifier", "raw", "-o", "-", join(app, "Contents", "Info.plist")]);
    return stdout.trim();
  } catch {
    return "";
  }
}

async function appIsRunning(app) {
  const { stdout } = await runFile("/bin/ps", ["-axo", "command="], { maxBuffer: 16 * 1024 * 1024 });
  const prefix = join(app, "Contents", "MacOS") + "/";
  return stdout.split("\n").some(line => line.startsWith(prefix));
}

export async function openBrowser(choice, { english, name }) {
  if (choice === "default") {
    await runFile("/usr/bin/open", [robloxUrl]);
    return { name: name || "trình duyệt mặc định", english: "unsupported" };
  }
  if (!choice.startsWith("/") || !choice.endsWith(".app") || !existsSync(choice)) {
    throw new Error("Không tìm thấy trình duyệt đã chọn: " + choice);
  }
  const label = name || choice.split("/").pop().replace(/\.app$/, "");
  const args = ["-a", choice, robloxUrl];
  let result = "unsupported";
  if (english && chromiumBundles.has(await bundleId(choice))) {
    // Arguments only reach a browser that is starting, not one already open.
    if (await appIsRunning(choice)) result = "running";
    else {
      args.push("--args", "--accept-lang=en-US,en,vi-VN,vi");
      result = "applied";
    }
  }
  await runFile("/usr/bin/open", args);
  return { name: label, english: result };
}
