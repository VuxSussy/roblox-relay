import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync } from "node:fs";
import { basename, join, win32 } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { relayConfigDirectory } from "./relay-config.mjs";

// Windows: the relay is offered to every browser through the per-user Windows
// proxy setting (Internet Settings > AutoConfigURL, writable without admin
// rights). windows-persistence.ps1 changes it and runs the background relay.
export const name = "Windows";
const robloxUrl = "https://www.roblox.com/";
const appDirectory = fileURLToPath(new URL(".", import.meta.url));
const backgroundPath = join(relayConfigDirectory, "background.json");
const runFile = promisify(execFile);
let say = console.log;

export function configure(options) {
  say = options.say;
}

// Runs windows-persistence.ps1 and shows its output. Its last line explains a failure.
async function persistence(mode, args = []) {
  const powershell = join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const child = spawn(powershell, [
    "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(appDirectory, "windows-persistence.ps1"),
    "-Mode", mode, ...args
  ], { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  let last = "";
  for (const stream of [child.stdout, child.stderr]) {
    createInterface({ input: stream }).on("line", line => {
      if (!line.trim()) return;
      last = line.trim();
      say(line);
    });
  }
  // "exit", not "close": a process started by the script could keep the pipes open.
  const [status] = await once(child, "exit");
  if (status !== 0) throw new Error(last || "Không thay đổi được cài đặt proxy của Windows.");
}

export function readBackground() {
  try {
    return JSON.parse(readFileSync(backgroundPath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

export async function enableBackground(nodePath) {
  await persistence("Enable", ["-NodePath", nodePath]);
}

export async function disableBackground() {
  await persistence("Disable");
}

export async function ensureBackground() {
  await persistence("Ensure");
}

export async function startSession() {
  await persistence("SessionOn");
}

export async function endSession() {
  await persistence("SessionOff");
}

// SessionOn checks that no other proxy is set and replaces the relay's own
// setting, so a setting left by a session that crashed needs nothing extra.
export async function endStaleSession() {}

// Chromium browsers accept --accept-lang, which puts English first for Roblox.
// browser.exe is Cốc Cốc (and Yandex).
const chromiumImages = new Set(["chrome.exe", "msedge.exe", "brave.exe", "vivaldi.exe", "chromium.exe", "browser.exe", "thorium.exe"]);

async function imageIsRunning(image) {
  const args = ["/FI", "IMAGENAME eq " + image, "/FO", "CSV", "/NH"];
  const session = process.env.ROBLOX_RELAY_WINDOWS_SESSION;
  if (/^\d+$/.test(session ?? "")) args.push("/FI", "SESSION eq " + session);
  const tasklist = join(process.env.SystemRoot || "C:\\Windows", "System32", "tasklist.exe");
  const { stdout } = await runFile(tasklist, args, { windowsHide: true });
  return stdout.split(/\r?\n/).some(line => line.toLowerCase().startsWith('"' + image.toLowerCase() + '",'));
}

export async function openBrowser(choice, { english, name }) {
  if (choice === "default") {
    const rundll32 = join(process.env.SystemRoot || "C:\\Windows", "System32", "rundll32.exe");
    const child = spawn(rundll32, ["url.dll,FileProtocolHandler", robloxUrl], { stdio: "ignore", detached: true, windowsHide: true });
    await once(child, "spawn");
    child.unref();
    return { name: name || "trình duyệt mặc định", english: "unsupported" };
  }
  if (!win32.isAbsolute(choice) || !/\.exe$/i.test(choice) || !existsSync(choice)) {
    throw new Error("Không tìm thấy trình duyệt đã chọn: " + choice);
  }
  const image = basename(choice).toLowerCase();
  const label = name || basename(choice, ".exe");
  const args = [robloxUrl];
  let result = "unsupported";
  if (english && chromiumImages.has(image)) {
    // Switches only reach a browser that is starting, not one already open.
    result = (await imageIsRunning(image)) ? "running" : "applied";
    args.unshift("--accept-lang=en-US,en,vi-VN,vi");
  }
  const child = spawn(choice, args, { stdio: "ignore", detached: true });
  await once(child, "spawn");
  child.unref();
  return { name: label, english: result };
}
