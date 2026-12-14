import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { findProxyOverrides } from "./browser-proxy.mjs";
import { readRelayConfig, relayConfigDirectory, relayConfigPath } from "./relay-config.mjs";

// The setup and launch logic shared by the Windows app (gui.ps1) and the macOS
// app (macos-gui.js). Everything that differs between the two systems (system
// proxy, background relay, opening a browser) lives in system-*.mjs.
const system = await import(process.platform === "win32" ? "./system-windows.mjs" : "./system-macos.mjs");

const appDirectory = fileURLToPath(new URL(".", import.meta.url));
const wranglerVersion = "4.173.1";
const deploymentPath = join(relayConfigDirectory, "deployment.json");

// --gui: an app runs this script. Progress goes to stdout as "@@relay {json}"
// lines; the app answers questions with JSON lines on stdin and can send
// {"stop":true} to stop. When stdin ends (the app quit), the relay stops too.
const gui = process.argv.includes("--gui");
const [modeArg] = process.argv.slice(2).filter(arg => !arg.startsWith("--"));
const option = name => process.argv.find(arg => arg.startsWith("--" + name + "="))?.slice(name.length + 3);
// "default" or the browser's path (an .exe on Windows, an .app on macOS).
const browserChoice = option("browser") || "default";
const browserName = option("browser-name");
// Roblox picks the page language (www.roblox.com/vi/...) from the browser's
// Accept-Language header on every request; put English first so the
// international English site opens. Chromium browsers save this in the profile.
const englishRoblox = !process.argv.includes("--keep-language");
const childStdin = gui ? "ignore" : "inherit";
const children = new Set();

// The app may quit while this process still writes progress lines.
process.stdout.on("error", () => {});

function emit(event) {
  if (gui) process.stdout.write("@@relay " + JSON.stringify(event) + "\n");
}

function step(id, state, detail, note) {
  emit({ type: "step", id, state, detail, ...(note ? { note } : {}) });
}

function say(text) {
  if (gui) emit({ type: "info", text });
  else console.log(text);
}

system.configure({ say });

// ---------- messages from the app (GUI mode) ----------
const waiters = [];
let stdinClosed = false;
let finished = false;
let stopSession = null;

function requestStop() {
  if (finished) return;
  if (stopSession) return stopSession();
  // Not in a session yet (installing, logging in...): stop the commands that run and quit.
  for (const child of children) child.kill();
  emit({ type: "error", text: "Đã dừng." });
  finished = true;
  setTimeout(() => process.exit(1), 300);
}

if (gui) {
  const lines = createInterface({ input: process.stdin });
  lines.on("line", line => {
    let message;
    // Windows PowerShell's stdin writer may put a UTF-8 BOM before the first line.
    try { message = JSON.parse(line.replace(/^﻿/, "")); } catch { return; }
    if (message?.stop) return requestStop();
    waiters.shift()?.(message ?? {});
  });
  lines.on("close", () => {
    stdinClosed = true;
    for (const waiter of waiters.splice(0)) waiter({ cancel: true });
    requestStop();
  });
}

async function guiRequest(kind, data = {}) {
  emit({ type: "ask", kind, ...data });
  const answer = stdinClosed ? { cancel: true } : await new Promise(resolve => waiters.push(resolve));
  if (answer.cancel) throw new Error("Đã hủy.");
  return answer.value;
}

async function ask(question, hidden = false) {
  const output = hidden ? new Writable({ write(_chunk, _encoding, done) { done(); } }) : process.stdout;
  const input = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  try {
    if (hidden) process.stdout.write(question);
    return (await input.question(hidden ? "" : question)).trim();
  } finally {
    input.close();
    if (hidden) process.stdout.write("\n");
  }
}

function validateConfig(worker, key) {
  let url;
  try { url = new URL(worker); } catch {}
  if (!url || url.protocol !== "https:" || !url.hostname.endsWith(".workers.dev") ||
      url.port || url.href !== url.origin + "/") {
    throw new Error("Nhập URL HTTPS gốc của Worker trên workers.dev.");
  }
  if (typeof key !== "string" || !/^[0-9a-f]{64}$/.test(key)) {
    throw new Error("Khóa relay cần đủ 64 ký tự hex viết thường.");
  }
  return { worker: url.origin, key };
}

async function checkWorker({ worker, key }) {
  let response;
  try {
    response = await fetch(worker + "/health", {
      headers: { Authorization: "Bearer " + key },
      redirect: "error",
      signal: AbortSignal.timeout(7000)
    });
  } catch {
    throw new Error("Không kết nối được tới Worker. Kiểm tra mạng và URL workers.dev.");
  }
  if (!response.ok || !(await response.json()).ok) {
    throw new Error(`Worker không xác nhận được kết nối (HTTP ${response.status}). Kiểm tra URL và khóa relay.`);
  }
}

async function runChild(command, args, options, capture, quietErrors, failure) {
  const stdio = capture ? ["ignore", "pipe", quietErrors ? "ignore" : "inherit"] : [childStdin, "inherit", "inherit"];
  const child = spawn(command, args, { ...options, stdio });
  children.add(child);
  const completed = once(child, "close");
  let output = "";
  if (capture) {
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", chunk => { output += chunk; });
  }
  try {
    const [status] = await completed;
    if (status !== 0) throw new Error(`${failure} (mã thoát ${status ?? "không rõ"}).`);
  } finally {
    children.delete(child);
  }
  return output;
}

function runNpm(args, options, capture = false) {
  if (process.platform === "win32") {
    const npmCli = join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
    return runChild(process.execPath, [npmCli, ...args], options, capture, true, "Lệnh npm thất bại");
  }
  // The macOS app puts the folder of the Node.js it found first on PATH.
  return runChild("npm", args, options, capture, true, "Lệnh npm thất bại");
}

const wranglerDirectory = join(relayConfigDirectory, "wrangler-" + wranglerVersion);
const wranglerCli = join(wranglerDirectory, "node_modules", "wrangler", "bin", "wrangler.js");
const wranglerReady = join(wranglerDirectory, "installed.ok");

function runWrangler(args, options, capture = false, quiet = false) {
  return runChild(process.execPath, [wranglerCli, ...args], options, capture, quiet, "Lệnh Wrangler thất bại");
}

// Wrangler is installed into its own folder instead of the shared npx cache.
// Lifecycle scripts are skipped: the esbuild/workerd postinstall checks run
// native executables, which Windows security features or antivirus can lock or
// block, and an interrupted run leaves the npx cache broken. Deploying with
// --no-bundle means none of those executables are needed.
async function ensureWrangler() {
  step("wrangler", "active", "Đang chuẩn bị Wrangler, công cụ triển khai của Cloudflare...");
  if (existsSync(wranglerReady) && existsSync(wranglerCli)) return step("wrangler", "done", "Wrangler đã sẵn sàng.");
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      rmSync(wranglerDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
      mkdirSync(wranglerDirectory, { recursive: true });
      writeFileSync(join(wranglerDirectory, "package.json"), '{"private":true}\n');
      await runNpm(["install", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error",
        "--prefer-online", "wrangler@" + wranglerVersion], { cwd: wranglerDirectory });
      await runWrangler(["--version"], { cwd: wranglerDirectory }, true);
      writeFileSync(wranglerReady, wranglerVersion + "\n");
      return step("wrangler", "done", "Đã tải Wrangler.");
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        say(`Tải Wrangler chưa thành công (lần ${attempt}/3), đang thử lại...`);
        await delay(3000);
      }
    }
  }
  throw new Error("Không tải được Wrangler. Kiểm tra kết nối mạng, tạm cho phép thư mục " +
    relayConfigDirectory + " trong phần mềm diệt virus, rồi chạy lại. (" + lastError.message + ")");
}

function removeStaleDeployFolders() {
  let entries = [];
  try { entries = readdirSync(relayConfigDirectory); } catch {}
  for (const entry of entries) {
    if (/^deploy-[A-Za-z0-9]{6}$/.test(entry)) {
      try { rmSync(join(relayConfigDirectory, entry), { recursive: true, force: true, maxRetries: 3 }); } catch {}
    }
  }
}

function writePrivateJson(path, data) {
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n", { flag: "wx", mode: 0o600 });
}

async function cloudflareRequest(token, path, body) {
  const response = await fetch("https://api.cloudflare.com/client/v4" + path, {
    method: body ? "PUT" : "GET",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(15000)
  });
  const data = await response.json();
  if (response.ok && data.success) return data.result;
  if (!body && path.endsWith("/workers/subdomain") && data.errors?.some(error => error.code === 10007)) return null;
  throw new Error(`Cloudflare trả HTTP ${response.status} (mã ${data.errors?.map(error => error.code).join(", ") || "không rõ"}).`);
}

// Returns the token of a Wrangler login already saved on this machine, refreshed
// if expired, or null when there is none or it cannot list accounts.
async function existingCloudflareToken(cwd, env) {
  try {
    const credentials = JSON.parse(await runWrangler(["auth", "token", "--json"], { cwd, env }, true, true));
    if (credentials?.type !== "oauth" || !credentials.token) return null;
    await cloudflareRequest(credentials.token, "/accounts?per_page=50");
    return credentials.token;
  } catch {
    return null;
  }
}

async function loginToCloudflare(cwd, env) {
  step("cloudflare", "wait", "Trình duyệt sẽ mở trang Cloudflare. Hãy đăng nhập rồi bấm Allow, sau đó quay lại đây.");
  if (!gui) console.log("Hãy đăng nhập và chọn Allow trong cửa sổ Cloudflare.");
  await runWrangler(["login", "--scopes", "account:read", "user:read", "workers_scripts:write"], { cwd, env });
  let credentials;
  try {
    credentials = JSON.parse(await runWrangler(["auth", "token", "--json"], { cwd, env }, true));
  } catch {
    throw new Error("Không đọc được phiên Cloudflare từ Wrangler. Chạy lại Setup và chấp thuận đăng nhập.");
  }
  if (credentials?.type !== "oauth" || !credentials.token) {
    throw new Error("Wrangler chưa xác nhận phiên đăng nhập Cloudflare.");
  }
  return credentials.token;
}

async function prepareAccount(token, savedAccountId) {
  const accounts = await cloudflareRequest(token, "/accounts?per_page=50");
  let account = savedAccountId ? accounts.find(entry => entry.id === savedAccountId) : accounts[0];
  if (!savedAccountId && accounts.length > 1) {
    if (gui) {
      account = accounts[Number(await guiRequest("account", { options: accounts.map(entry => entry.name) }))];
    } else {
      accounts.forEach((entry, index) => console.log(`${index + 1}. ${entry.name}`));
      account = accounts[Number(await ask("Chọn tài khoản Cloudflare để triển khai: ")) - 1];
    }
  }
  if (!account || !/^[a-f0-9]{32}$/.test(account.id)) {
    throw new Error("Không tìm thấy tài khoản Cloudflare phù hợp. Kiểm tra tài khoản đăng nhập rồi chạy lại Setup.");
  }

  const endpoint = `/accounts/${account.id}/workers/subdomain`;
  const current = await cloudflareRequest(token, endpoint);
  if (!current?.subdomain) {
    const suffix = createHash("sha256").update(account.id).digest("hex").slice(0, 16);
    const subdomain = "web-relay-" + suffix;
    await cloudflareRequest(token, endpoint, { subdomain });
  }
  return account.id;
}

// Reuses a saved Wrangler login when it works; otherwise (or with forceLogin)
// opens the Cloudflare consent page. `reused` tells the caller a later failure
// may just mean the saved login lacks a permission, so a fresh login can help.
async function prepareCloudflare(cwd, savedAccountId, forceLogin = false) {
  const env = { ...process.env, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false" };
  for (const name of ["CLOUDFLARE_API_TOKEN", "CF_API_TOKEN", "CLOUDFLARE_API_KEY", "CF_API_KEY",
    "CLOUDFLARE_EMAIL", "CF_EMAIL", "CLOUDFLARE_ACCOUNT_ID", "CF_ACCOUNT_ID"]) {
    delete env[name];
  }
  step("cloudflare", "active", "Đang kiểm tra phiên đăng nhập Cloudflare...");
  const saved = forceLogin ? null : await existingCloudflareToken(cwd, env);
  if (saved) {
    say("Đang dùng phiên đăng nhập Cloudflare có sẵn trên máy.");
    try {
      const accountId = await prepareAccount(saved, savedAccountId);
      step("cloudflare", "done", "Dùng phiên đăng nhập có sẵn.");
      return { accountId, env, reused: true };
    } catch (error) {
      say(`Phiên có sẵn chưa dùng được (${error.message}). Cần đăng nhập lại.`);
    }
  }
  const token = await loginToCloudflare(cwd, env);
  step("cloudflare", "active", "Đã đăng nhập. Đang chuẩn bị tài khoản...");
  const accountId = await prepareAccount(token, savedAccountId);
  step("cloudflare", "done", "Đã đăng nhập Cloudflare.");
  return { accountId, env, reused: false };
}

async function deployWorker() {
  if (!existsSync(deploymentPath)) {
    writePrivateJson(deploymentPath, {
      name: "roblox-web-relay-" + randomBytes(6).toString("hex"),
      key: randomBytes(32).toString("hex")
    });
  }
  const { name, key, accountId: savedAccountId } = JSON.parse(readFileSync(deploymentPath, "utf8"));
  if (typeof name !== "string" || !/^roblox-web-relay-[a-f0-9]{12}$/.test(name) ||
      typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key)) {
    throw new Error("Tệp deployment.json không hợp lệ.");
  }

  removeStaleDeployFolders();
  await ensureWrangler();
  const cwd = mkdtempSync(join(relayConfigDirectory, "deploy-"));
  const output = join(cwd, "result.jsonl");
  try {
    copyFileSync(join(appDirectory, "wrangler.jsonc"), join(cwd, "wrangler.jsonc"));
    // --no-bundle uploads only the entry file, so inline hosts.mjs into it.
    const hostsImport = /^import \{ robloxHost \} from "\.\/hosts\.mjs";\r?\n/m;
    const workerSource = readFileSync(join(appDirectory, "worker.mjs"), "utf8");
    if (!hostsImport.test(workerSource)) throw new Error("worker.mjs không đúng định dạng mong đợi.");
    writeFileSync(join(cwd, "worker.mjs"),
      // Extra named exports (like the PAC string) make the Workers runtime reject the script.
      readFileSync(join(appDirectory, "hosts.mjs"), "utf8").replace(/^export /gm, "") + "\n" + workerSource.replace(hostsImport, ""));
    writePrivateJson(join(cwd, "secret.json"), { RELAY_KEY: key });
    let { accountId, env, reused } = await prepareCloudflare(cwd, savedAccountId);
    if (!savedAccountId) {
      const pending = join(cwd, "deployment.json");
      writePrivateJson(pending, { name, key, accountId });
      renameSync(pending, deploymentPath);
    }
    // --no-bundle uploads worker.mjs as-is, so esbuild.exe never runs.
    const deploy = () => step("deploy", "active", "Đang tải Worker lên Cloudflare...") || runWrangler(["deploy", "--no-bundle", "--name", name, "--secrets-file", "secret.json"], {
      cwd, env: { ...env, CLOUDFLARE_ACCOUNT_ID: accountId, WRANGLER_OUTPUT_FILE_PATH: output }
    });
    try {
      await deploy();
    } catch (error) {
      if (!reused) throw error;
      // The saved login may lack permission to deploy Workers: log in once and retry.
      say("Triển khai bằng phiên có sẵn chưa thành công. Cần đăng nhập lại để cấp quyền.");
      ({ accountId, env } = await prepareCloudflare(cwd, accountId, true));
      await deploy();
    }
    const records = readFileSync(output, "utf8").trim().split("\n").map(line => JSON.parse(line));
    const targets = records.findLast(record => record.type === "deploy" && record.worker_name === name)?.targets ?? [];
    const worker = targets.find(target => /^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/i.test(target));
    if (!worker) throw new Error("Worker chưa có URL workers.dev. Bật workers.dev rồi chạy lại bước cài đặt.");
    const config = validateConfig(worker, key);
    // A new Worker, and especially a newly registered workers.dev subdomain, can
    // answer 404 for a minute or more before the deployment reaches every edge.
    const started = Date.now();
    for (;;) {
      const waited = Math.round((Date.now() - started) / 1000);
      step("deploy", "active", `Đang chờ Worker mới sẵn sàng (${waited} giây). Lần đầu có thể mất 1–3 phút...`);
      try {
        await checkWorker(config);
        step("deploy", "done", "Worker đang chạy: " + config.worker);
        return config;
      } catch (error) {
        if (Date.now() - started > 180000) {
          throw new Error("Worker đã triển khai nhưng sau 3 phút vẫn chưa trả lời. Chờ thêm vài phút rồi bấm lại nút cài đặt. (" + error.message + ")");
        }
        await delay(5000);
      }
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 3 });
  }
}

async function createConfig(joinExisting) {
  mkdirSync(relayConfigDirectory, { recursive: true, mode: 0o700 });

  let config;
  if (joinExisting) {
    let worker, key;
    if (gui) ({ worker, key } = await guiRequest("join"));
    else {
      worker = await ask("URL Worker: ");
      key = await ask("Khóa relay (ẩn khi nhập): ", true);
    }
    step("deploy", "active", "Đang kiểm tra Worker có sẵn...");
    config = validateConfig(worker, key);
    await checkWorker(config);
    step("deploy", "done", "Worker đang chạy: " + config.worker);
  } else {
    config = await deployWorker();
  }
  const pending = { ...config, modePending: true };
  writePrivateJson(relayConfigPath, pending);
  if (!joinExisting) rmSync(deploymentPath, { force: true });
  say("Đã lưu địa chỉ Worker và khóa relay.");
  return pending;
}

function finishFirstRun(config) {
  const temporary = join(relayConfigDirectory, "relay-" + randomBytes(8).toString("hex") + ".tmp");
  try {
    // windowsModePending: written by earlier versions of the Windows app.
    const { modePending, windowsModePending, ...saved } = config;
    writePrivateJson(temporary, saved);
    renameSync(temporary, relayConfigPath);
  } finally {
    rmSync(temporary, { force: true });
  }
}

async function chooseRelayMode() {
  const active = Boolean(system.readBackground());
  const defaultChoice = active ? "2" : "1";
  let choice;
  step("mode", "wait", "Chọn cách chạy relay.");
  if (gui) {
    choice = String(await guiRequest("mode", { active, default: defaultChoice }));
    if (choice !== "1" && choice !== "2") throw new Error("Lựa chọn chế độ không hợp lệ.");
  } else {
    console.log("1. Theo phiên. Relay chỉ chạy khi bạn mở Roblox bằng app và dừng khi bạn bấm Dừng (Ctrl+C).");
    console.log(`2. Luôn bật. Relay tự chạy khi đăng nhập ${system.name}, cho các trình duyệt dùng cài đặt proxy của hệ thống.`);
    if (active) console.log("Chế độ Luôn bật đang được dùng. Chọn 1 để tắt chế độ này.");
    do {
      choice = (await ask(`Chọn 1 hoặc 2 [${defaultChoice}]: `)) || defaultChoice;
    } while (choice !== "1" && choice !== "2");
  }
  step("mode", "active", choice === "2" ? "Đang bật chế độ Luôn bật..." : "Đang lưu chế độ Theo phiên...");

  if (choice === "2") {
    await system.enableBackground(process.env.ROBLOX_RELAY_NODE || process.execPath);
    step("mode", "done", "Luôn bật: mở Roblox trực tiếp trong trình duyệt, không cần mở app.");
    if (!gui) console.log("Đã bật relay lâu dài. Bạn có thể mở Roblox trực tiếp trong trình duyệt. Dùng nút Tắt Luôn bật trong app để tắt.");
  } else {
    if (active) await system.disableBackground();
    step("mode", "done", "Theo phiên: relay chỉ chạy khi bạn mở Roblox từ app này.");
  }
}

// Browsers with a proxy extension or a proxy setting of their own skip the
// system setting, so they do not reach Roblox through the relay.
function proxyNote() {
  let overrides = [];
  try { overrides = findProxyOverrides(); } catch {}
  if (!overrides.length) return undefined;
  return "Không đi qua relay: " + overrides.map(entry => entry.browser + " (" + entry.reason + ")").join(", ") +
    ". Tắt tiện ích VPN/proxy, hoặc chọn dùng proxy của hệ thống trong cài đặt trình duyệt, rồi tải lại trang.";
}

function notes(opened) {
  return [proxyNote(), languageNote(opened)].filter(Boolean).join(" ") || undefined;
}

// Roblox shows the Vietnamese site when the browser asks for Vietnamese first;
// tell the user when the app could not put English first.
function languageNote(opened) {
  if (!englishRoblox || opened.english === "applied") return undefined;
  if (opened.english === "running") {
    return `${opened.name} đang mở nên app chưa đổi được ngôn ngữ. Nếu Roblox hiện tiếng Việt, thoát hẳn ${opened.name} rồi bấm Mở Roblox lần nữa.`;
  }
  return `Nếu Roblox hiện tiếng Việt, đưa English lên đầu danh sách ngôn ngữ trong cài đặt của ${opened.name}.`;
}

async function openBrowser() {
  return system.openBrowser(browserChoice, { english: englishRoblox, name: browserName });
}

async function openRoblox() {
  step("browser", "active", "Đang chuẩn bị mở Roblox...");
  if (system.readBackground()) {
    await system.ensureBackground();
    // The system proxy setting already sends roblox.com from every browser to the relay.
    const opened = await openBrowser();
    step("browser", "done", `Đã mở Roblox trong ${opened.name}. Relay chạy nền, bạn có thể đóng app này.`, notes(opened));
    emit({ type: "done", text: `Đã mở Roblox trong ${opened.name}.` });
    if (!gui) console.log(`Đã mở Roblox trong ${opened.name}.`);
    return;
  }

  // A session that ended without cleaning up (power loss, force quit) may have
  // left the system proxy pointing at the relay.
  await system.endStaleSession();
  const { listener, stopRelay } = await import("./bridge.mjs");
  if (!listener.listening) await once(listener, "listening");
  const stopped = new Promise(resolve => { stopSession = resolve; });
  const signals = process.platform === "win32" ? ["SIGINT", "SIGBREAK"] : ["SIGINT", "SIGTERM", "SIGHUP"];
  for (const signal of signals) process.on(signal, requestStop);
  try {
    step("browser", "active", "Đang bật proxy hệ thống cho roblox.com và rbxcdn.com...");
    await system.startSession();
    if (stdinClosed) return;
    const opened = await openBrowser();
    const note = notes(opened);
    step("browser", "running", `Relay đang chạy (đã mở Roblox trong ${opened.name}). Giữ app mở trong khi chơi; bấm Dừng khi xong.`, note);
    if (!gui) console.log("Relay đang chạy cho các trình duyệt dùng cài đặt proxy của hệ thống. Giữ cửa sổ này mở trong khi chơi, nhấn Ctrl+C để dừng." + (note ? "\n" + note : ""));
    await stopped;
    step("browser", "done", "Đã dừng relay và khôi phục cài đặt proxy.");
    emit({ type: "done", text: "Đã dừng relay và khôi phục cài đặt proxy." });
  } finally {
    stopSession = null;
    try {
      await system.endSession();
    } catch (error) {
      say("Không khôi phục được cài đặt proxy: " + error.message);
      process.exitCode = 1;
    }
    stopRelay();
    for (const signal of signals) process.off(signal, requestStop);
  }
}

async function disableBackground() {
  step("mode", "active", "Đang tắt chế độ Luôn bật...");
  await system.disableBackground();
  step("mode", "done", "Đã tắt Luôn bật và gỡ cài đặt proxy hệ thống.");
  emit({ type: "done", text: "Đã tắt chế độ Luôn bật và gỡ cài đặt proxy hệ thống." });
  if (!gui) console.log("Đã tắt chế độ Luôn bật.");
}

try {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 19)) {
    throw new Error("Cài Node.js LTS từ phiên bản 22.19.0 trở lên.");
  }
  const mode = modeArg ?? "open";
  if (!["open", "setup", "join", "disable"].includes(mode)) throw new Error("Lệnh không hợp lệ: " + mode);
  if (mode === "disable") {
    await disableBackground();
  } else {
    const configuring = mode === "setup" || mode === "join";
    const hasConfig = existsSync(relayConfigPath);
    step("deps", "active", "Đang cài các gói cần dùng...");
    if (configuring || !hasConfig || !existsSync(join(appDirectory, "node_modules", "ws", "index.js"))) {
      await runNpm(["ci"], { cwd: appDirectory });
    }
    step("deps", "done", "Các gói đã sẵn sàng.");

    if (hasConfig || mode === "join") {
      step("wrangler", "skip", "Không cần.");
      step("cloudflare", "skip", "Không cần.");
    }
    const config = hasConfig ? readRelayConfig() : await createConfig(mode === "join");
    if (hasConfig) {
      step("deploy", "active", "Đang kiểm tra Worker...");
      await checkWorker(validateConfig(config.worker, config.key));
      step("deploy", "done", "Worker đang chạy: " + config.worker);
    }
    const pending = config.modePending || config.windowsModePending;
    if (configuring || pending) {
      await chooseRelayMode();
      if (pending) finishFirstRun(config);
    } else {
      step("mode", "skip", system.readBackground() ? "Đang dùng chế độ Luôn bật." : "Đang dùng chế độ Theo phiên.");
    }
    await openRoblox();
  }
} catch (error) {
  if (!finished) {
    const message = error.code === "EADDRINUSE" ? "Relay đang chạy hoặc cổng 1081 đang bận. Đóng phiên relay khác rồi thử lại."
      : error.message;
    if (gui) emit({ type: "error", text: message });
    else console.error(message);
    process.exitCode = 1;
  }
} finally {
  finished = true;
  // The reader of the app's messages keeps stdin open, which would stop Node from exiting.
  if (gui) process.stdin.destroy();
}
