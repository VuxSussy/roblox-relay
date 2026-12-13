import { execFile, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { pac } from "./hosts.mjs";
import { readRelayConfig, relayConfigDirectory, relayConfigPath } from "./relay-config.mjs";

const appDirectory = fileURLToPath(new URL(".", import.meta.url));
const wrangler = ["exec", "--yes", "--package=wrangler@4.173.1", "--", "wrangler"];
const robloxUrl = "https://www.roblox.com/";
const deploymentPath = join(relayConfigDirectory, "deployment.json");
const backgroundPath = join(relayConfigDirectory, "background.json");
const runFile = promisify(execFile);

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

async function runNpm(args, options, capture = false) {
  const stdio = capture ? ["ignore", "pipe", "ignore"] : "inherit";
  const npmCli = join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  const child = process.platform === "win32"
    ? spawn(process.execPath, [npmCli, ...args], { ...options, stdio })
    : spawn("npm", args, { ...options, stdio });
  const completed = once(child, "close");
  let output = "";
  if (capture) {
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", chunk => { output += chunk; });
  }
  const [status] = await completed;
  if (status !== 0) throw new Error(`Lệnh npm thất bại (mã thoát ${status ?? "không rõ"}).`);
  return output;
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

async function prepareCloudflare(cwd, savedAccountId) {
  const env = { ...process.env, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false" };
  for (const name of ["CLOUDFLARE_API_TOKEN", "CF_API_TOKEN", "CLOUDFLARE_API_KEY", "CF_API_KEY",
    "CLOUDFLARE_EMAIL", "CF_EMAIL", "CLOUDFLARE_ACCOUNT_ID", "CF_ACCOUNT_ID"]) {
    delete env[name];
  }
  console.log("Hãy đăng nhập và chọn Allow trong cửa sổ Cloudflare.");
  await runNpm([...wrangler, "login", "--scopes", "account:read", "user:read", "workers_scripts:write"], { cwd, env });
  let credentials;
  try {
    credentials = JSON.parse(await runNpm([...wrangler, "auth", "token", "--json"], { cwd, env }, true));
  } catch {
    throw new Error("Không đọc được phiên Cloudflare từ Wrangler. Chạy lại Setup và chấp thuận đăng nhập.");
  }
  if (credentials?.type !== "oauth" || !credentials.token) {
    throw new Error("Wrangler chưa xác nhận phiên đăng nhập Cloudflare.");
  }

  const accounts = await cloudflareRequest(credentials.token, "/accounts?per_page=50");
  let account = savedAccountId ? accounts.find(entry => entry.id === savedAccountId) : accounts[0];
  if (!savedAccountId && accounts.length > 1) {
    accounts.forEach((entry, index) => console.log(`${index + 1}. ${entry.name}`));
    account = accounts[Number(await ask("Chọn tài khoản Cloudflare để triển khai: ")) - 1];
  }
  if (!account || !/^[a-f0-9]{32}$/.test(account.id)) {
    throw new Error("Không tìm thấy tài khoản Cloudflare phù hợp. Kiểm tra tài khoản đăng nhập rồi chạy lại Setup.");
  }

  const endpoint = `/accounts/${account.id}/workers/subdomain`;
  const current = await cloudflareRequest(credentials.token, endpoint);
  if (!current?.subdomain) {
    const suffix = createHash("sha256").update(account.id).digest("hex").slice(0, 16);
    const subdomain = "web-relay-" + suffix;
    await cloudflareRequest(credentials.token, endpoint, { subdomain });
  }
  return { accountId: account.id, env };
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

  const cwd = mkdtempSync(join(relayConfigDirectory, "deploy-"));
  const output = join(cwd, "result.jsonl");
  try {
    for (const file of ["wrangler.jsonc", "worker.mjs", "hosts.mjs"]) {
      copyFileSync(join(appDirectory, file), join(cwd, file));
    }
    writePrivateJson(join(cwd, "secret.json"), { RELAY_KEY: key });
    const { accountId, env } = await prepareCloudflare(cwd, savedAccountId);
    if (!savedAccountId) {
      const pending = join(cwd, "deployment.json");
      writePrivateJson(pending, { name, key, accountId });
      renameSync(pending, deploymentPath);
    }
    await runNpm([...wrangler, "deploy", "--name", name, "--secrets-file", "secret.json"], {
      cwd, env: { ...env, CLOUDFLARE_ACCOUNT_ID: accountId, WRANGLER_OUTPUT_FILE_PATH: output }
    });
    const records = readFileSync(output, "utf8").trim().split("\n").map(line => JSON.parse(line));
    const targets = records.findLast(record => record.type === "deploy" && record.worker_name === name)?.targets ?? [];
    const worker = targets.find(target => /^https:\/\/[a-z0-9.-]+\.workers\.dev\/?$/i.test(target));
    if (!worker) throw new Error("Worker chưa có URL workers.dev. Bật workers.dev rồi chạy lại bước cài đặt.");
    const config = validateConfig(worker, key);
    // A newly deployed hostname can take a few attempts to become reachable.
    for (let attempt = 1; ; attempt++) {
      try {
        await checkWorker(config);
        return config;
      } catch (error) {
        if (attempt === 5) throw error;
        await delay(2000);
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
    const worker = await ask("URL Worker: ");
    const key = await ask("Khóa relay (ẩn khi nhập): ", true);
    config = validateConfig(worker, key);
    await checkWorker(config);
  } else {
    config = await deployWorker();
  }
  const pending = { ...config, windowsModePending: true };
  writePrivateJson(relayConfigPath, pending);
  if (!joinExisting) rmSync(deploymentPath, { force: true });
  console.log("Đã lưu địa chỉ Worker và khóa relay.");
  return pending;
}

function finishFirstRun(config) {
  const temporary = join(relayConfigDirectory, "relay-" + randomBytes(8).toString("hex") + ".tmp");
  try {
    const { windowsModePending, ...saved } = config;
    writePrivateJson(temporary, saved);
    renameSync(temporary, relayConfigPath);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function findBrowser(preference) {
  const installDirectories = [process.env.LOCALAPPDATA, process.env.ProgramFiles, process.env["ProgramFiles(x86)"]];
  const browsers = [
    { name: "Chrome", vendor: "Google", product: "Chrome", executable: "chrome.exe" },
    { name: "Edge", vendor: "Microsoft", product: "Edge", executable: "msedge.exe" }
  ];
  for (const browser of browsers) {
    if (preference !== "auto" && preference !== browser.name.toLowerCase()) continue;
    const executable = installDirectories.filter(Boolean)
      .map(directory => join(directory, browser.vendor, browser.product, "Application", browser.executable))
      .find(path => existsSync(path));
    if (executable) return { ...browser, executable, image: browser.executable };
  }
  throw new Error(preference === "edge" ? "Không tìm thấy Microsoft Edge trên máy này."
    : "Không tìm thấy Chrome hoặc Microsoft Edge trên máy này.");
}

async function browserIsRunning(browser) {
  const args = ["/FI", "IMAGENAME eq " + browser.image, "/FO", "CSV", "/NH"];
  const session = process.env.ROBLOX_RELAY_WINDOWS_SESSION;
  if (/^\d+$/.test(session ?? "")) args.push("/FI", "SESSION eq " + session);
  const tasklist = join(process.env.SystemRoot || "C:\\Windows", "System32", "tasklist.exe");
  const { stdout } = await runFile(tasklist, args, { windowsHide: true });
  return stdout.split(/\r?\n/).some(line => line.toLowerCase().startsWith('"' + browser.image + '",'));
}

async function waitForBrowserExit(browser) {
  if (!(await browserIsRunning(browser))) return;
  const quitPage = browser.name === "Edge" ? "edge://quit" : "chrome://quit";
  console.log(`Lưu công việc rồi thoát hẳn ${browser.name}. Có thể mở ${quitPage} để thoát.`);
  if (browser.name === "Edge") console.log("Nếu Edge vẫn chạy nền, kiểm tra Startup boost trong edge://settings/system.");
  console.log("Relay sẽ tiếp tục khi trình duyệt đã thoát. Nhấn Ctrl+C nếu muốn dừng.");
  do {
    await delay(1500);
  } while (await browserIsRunning(browser));
}

function currentProfileArgs(browser) {
  const localData = process.env.LOCALAPPDATA || dirname(relayConfigDirectory);
  const userData = join(localData, browser.vendor, browser.product, "User Data");
  try {
    const profile = JSON.parse(readFileSync(join(userData, "Local State"), "utf8")).profile?.last_used;
    if (typeof profile === "string" && /^(Default|Profile \d+)$/.test(profile) &&
        existsSync(join(userData, profile, "Preferences"))) {
      return ["--profile-directory=" + profile];
    }
  } catch (error) {
    if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
  }
  return [];
}

function readBackground() {
  try {
    return JSON.parse(readFileSync(backgroundPath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function updateBackground(mode, args = []) {
  const powershell = join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const child = spawn(powershell, [
    "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(appDirectory, "windows-persistence.ps1"),
    "-Mode", mode, ...args
  ], { stdio: "inherit" });
  const [status] = await once(child, "exit");
  if (status !== 0) throw new Error("Không cập nhật được chế độ chạy nền. Xem thông báo ở trên.");
}

async function chooseRelayMode(browser) {
  const current = readBackground();
  const activeForBrowser = current?.browser === browser.name;
  const defaultChoice = activeForBrowser ? "2" : "1";
  const launcher = browser.name === "Edge" ? "Open Roblox in Edge.cmd" : "Open Roblox.cmd";
  console.log(`1. Theo phiên. Mở Roblox bằng ${launcher} khi cần.`);
  console.log(`2. Luôn bật. Relay tự chạy khi đăng nhập Windows và áp dụng cho mọi hồ sơ ${browser.name} của tài khoản Windows này.`);
  if (activeForBrowser) console.log(`Chế độ Luôn bật đang dùng cho ${browser.name}. Chọn 1 để tắt chế độ này.`);
  let choice;
  do {
    choice = (await ask(`Chọn 1 hoặc 2 [${defaultChoice}]: `)) || defaultChoice;
  } while (choice !== "1" && choice !== "2");

  if (choice === "2") {
    await updateBackground("Enable", [
      "-Browser", browser.name, "-NodePath", process.execPath,
      "-PacBase64", Buffer.from(pac).toString("base64")
    ]);
    console.log(`Đã bật relay lâu dài. Bạn có thể mở Roblox trực tiếp trong ${browser.name}. Dùng Disable Roblox Relay.cmd để tắt.`);
  } else if (activeForBrowser) {
    await updateBackground("Disable");
  }
}

function launchBrowser(browser, args, detached = false) {
  return spawn(browser.executable, [
    ...currentProfileArgs(browser), ...args, "--new-window", robloxUrl
  ], { stdio: "ignore", detached });
}

async function openRoblox(browser) {
  const background = readBackground();
  if (background) {
    await updateBackground("Ensure");
    const usesPolicy = background.browser === browser.name;
    if (!usesPolicy) await waitForBrowserExit(browser);
    const flags = usesPolicy ? [] : ["--proxy-pac-url=http://127.0.0.1:1081/roblox.pac"];
    const child = launchBrowser(browser, flags, true);
    await once(child, "spawn");
    child.unref();
    return;
  }

  await waitForBrowserExit(browser);
  const { listener, stopRelay } = await import("./bridge.mjs");
  if (!listener.listening) await once(listener, "listening");
  try {
    const pacUrl = `http://127.0.0.1:${listener.address().port}/roblox.pac`;
    console.log(`Đang mở ${browser.name}. Giữ cửa sổ này mở trong khi dùng Roblox.`);
    const child = launchBrowser(browser, [
      "--proxy-pac-url=" + pacUrl,
      "--disable-background-mode",
      "--no-first-run"
    ]);
    const [status] = await once(child, "exit");
    if (status !== 0) throw new Error(`${browser.name} thoát với mã ${status ?? "không rõ"}.`);
  } finally {
    stopRelay();
  }
}

try {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 19)) {
    throw new Error("Cài Node.js LTS từ phiên bản 22.19.0 trở lên.");
  }
  const browser = findBrowser(process.argv[3] ?? "auto");
  const mode = process.argv[2] ?? "open";
  const configuring = mode === "setup" || mode === "join";
  const hasConfig = existsSync(relayConfigPath);
  if (configuring || !hasConfig || !existsSync(join(appDirectory, "node_modules", "ws", "index.js"))) {
    await runNpm(["ci"], { cwd: appDirectory });
  }

  const config = hasConfig ? readRelayConfig() : await createConfig(mode === "join");
  if (hasConfig) {
    await checkWorker(validateConfig(config.worker, config.key));
  }
  if (configuring || config.windowsModePending) {
    await chooseRelayMode(browser);
    if (config.windowsModePending) finishFirstRun(config);
  }
  await openRoblox(browser);
} catch (error) {
  const message = error.code === "EADDRINUSE" ? "Relay đang chạy hoặc cổng đang bận. Đóng phiên relay trước rồi thử lại."
    : error.message;
  console.error(message);
  process.exitCode = 1;
}
