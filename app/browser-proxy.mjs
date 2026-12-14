import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// The relay reaches a browser through the system proxy setting. A browser
// skips that setting when a proxy or VPN extension controls its proxy
// (Chromium), or when it has a proxy setting of its own (Firefox, Zen). These
// checks find such browsers so the app can say which ones will not use the relay.
const pacUrl = "http://127.0.0.1:1081/roblox.pac";

const chromiumBrowsers = [
  { name: "Chrome", mac: "Google/Chrome", win: "Google\\Chrome\\User Data" },
  { name: "Edge", mac: "Microsoft Edge", win: "Microsoft\\Edge\\User Data" },
  { name: "Brave", mac: "BraveSoftware/Brave-Browser", win: "BraveSoftware\\Brave-Browser\\User Data" },
  { name: "Cốc Cốc", mac: "Coccoc", win: "CocCoc\\Browser\\User Data" },
  { name: "Vivaldi", mac: "Vivaldi", win: "Vivaldi\\User Data" },
  { name: "Chromium", mac: "Chromium", win: "Chromium\\User Data" },
  { name: "Arc", mac: "Arc/User Data" }
];

const firefoxBrowsers = [
  { name: "Firefox", mac: "Firefox", win: "Mozilla\\Firefox" },
  { name: "Zen", mac: "zen", win: "zen" }
];

function readJson(path) {
  try { return JSON.parse(readFileSync(path, "utf8")); } catch { return null; }
}

function enabled(extension) {
  const reasons = extension.disable_reasons;
  if (Array.isArray(reasons) ? reasons.length : reasons) return false;
  return extension.state !== 0;
}

// Names of enabled extensions that set a proxy other than "use the system setting".
export function chromiumProxyExtensions(...preferenceFiles) {
  const settings = Object.assign({}, ...preferenceFiles.map(prefs => prefs?.extensions?.settings ?? {}));
  return Object.entries(settings)
    .filter(([, extension]) => extension?.preferences?.proxy && extension.preferences.proxy.mode !== "system" && enabled(extension))
    .map(([id, extension]) => extension.manifest?.name || id);
}

// null when the profile follows the system proxy setting (the default, type 5)
// or uses the relay's PAC file itself.
export function firefoxProxyOverride(prefsText) {
  const pref = name => new RegExp('^user_pref\\("' + name.replace(/\./g, "\\.") + '",\\s*(.+?)\\);', "m").exec(prefsText)?.[1];
  const type = Number(pref("network.proxy.type") ?? 5);
  if (type === 5) return null;
  if (type === 2 && JSON.parse(pref("network.proxy.autoconfig_url") ?? '""') === pacUrl) return null;
  return type === 0 ? 'chọn "No proxy"' : "cài đặt proxy riêng";
}

// The profiles each Firefox install opens by default (profiles.ini).
export function firefoxDefaultProfiles(iniText) {
  const paths = new Set();
  let section = "", profile = {};
  const finish = () => { if (/^Profile/.test(section) && profile.Default === "1" && profile.Path) paths.add(profile.Path); };
  for (const raw of iniText.split(/\r?\n/)) {
    const line = raw.trim();
    const header = /^\[(.+)\]$/.exec(line);
    if (header) { finish(); section = header[1]; profile = {}; continue; }
    const [key, ...rest] = line.split("=");
    const value = rest.join("=");
    if (/^Install/.test(section) && key === "Default" && value) paths.add(value);
    else profile[key] = value;
  }
  finish();
  return [...paths];
}

function baseDirectories() {
  if (process.platform === "win32") {
    return { chromium: process.env.LOCALAPPDATA, firefox: process.env.APPDATA };
  }
  const support = join(homedir(), "Library", "Application Support");
  return { chromium: support, firefox: support };
}

export function findProxyOverrides() {
  const key = process.platform === "win32" ? "win" : "mac";
  const base = baseDirectories();
  const found = [];
  for (const browser of chromiumBrowsers) {
    if (!browser[key] || !base.chromium) continue;
    const userData = join(base.chromium, ...browser[key].split(/[\\/]/));
    if (!existsSync(userData)) continue;
    const names = readJson(join(userData, "Local State"))?.profile?.info_cache ?? {};
    let profiles = [];
    try { profiles = readdirSync(userData).filter(dir => /^(Default|Profile \d+)$/.test(dir)); } catch {}
    for (const dir of profiles) {
      const extensions = chromiumProxyExtensions(readJson(join(userData, dir, "Preferences")), readJson(join(userData, dir, "Secure Preferences")));
      if (!extensions.length) continue;
      const label = profiles.length > 1 ? browser.name + ' (hồ sơ "' + (names[dir]?.name || dir) + '")' : browser.name;
      found.push({ browser: label, reason: 'tiện ích "' + extensions.join('", "') + '"' });
    }
  }
  for (const browser of firefoxBrowsers) {
    if (!base.firefox) continue;
    const root = join(base.firefox, ...browser[key].split(/[\\/]/));
    let ini;
    try { ini = readFileSync(join(root, "profiles.ini"), "utf8"); } catch { continue; }
    for (const path of firefoxDefaultProfiles(ini)) {
      let prefs;
      try { prefs = readFileSync(join(root, ...path.split(/[\\/]/), "prefs.js"), "utf8"); } catch { continue; }
      const reason = firefoxProxyOverride(prefs);
      if (reason && !found.some(entry => entry.browser === browser.name)) found.push({ browser: browser.name, reason });
    }
  }
  return found;
}
