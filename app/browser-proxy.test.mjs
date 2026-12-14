import assert from "node:assert/strict";
import { test } from "node:test";
import { chromiumProxyExtensions, firefoxDefaultProfiles, firefoxProxyOverride } from "./browser-proxy.mjs";

test("finds Chromium extensions that control the proxy", () => {
  const secure = { extensions: { settings: {
    vpn: { manifest: { name: "Urban VPN Proxy" }, disable_reasons: [], preferences: { proxy: { mode: "direct" } } },
    off: { manifest: { name: "Disabled VPN" }, disable_reasons: [1], preferences: { proxy: { mode: "fixed_servers" } } },
    old: { manifest: { name: "Old disabled" }, state: 0, preferences: { proxy: { mode: "pac_script" } } },
    system: { manifest: { name: "Follows system" }, preferences: { proxy: { mode: "system" } } },
    plain: { manifest: { name: "Dark Reader" }, disable_reasons: [] }
  } } };
  assert.deepEqual(chromiumProxyExtensions(null, secure), ["Urban VPN Proxy"]);
  assert.deepEqual(chromiumProxyExtensions({}, {}), []);
});

test("reads Firefox and Zen proxy settings", () => {
  assert.equal(firefoxProxyOverride('user_pref("browser.startup.page", 3);\n'), null);
  assert.equal(firefoxProxyOverride('user_pref("network.proxy.type", 5);\n'), null);
  assert.equal(firefoxProxyOverride('user_pref("network.proxy.autoconfig_url", "http://127.0.0.1:1081/roblox.pac");\nuser_pref("network.proxy.type", 2);\n'), null);
  assert.match(firefoxProxyOverride('user_pref("network.proxy.autoconfig_url", "http://127.0.0.1:1082/roblox.pac");\nuser_pref("network.proxy.type", 2);\n'), /proxy riêng/);
  assert.match(firefoxProxyOverride('user_pref("network.proxy.type", 0);\n'), /"No proxy"/);
});

test("finds the profiles Firefox opens", () => {
  const ini = "[Install6ED3]\nDefault=Profiles/a.Default (release)\nLocked=1\n\n[Profile1]\nName=x\nIsRelative=1\nPath=Profiles/b.x\nDefault=1\n\n[Profile0]\nPath=Profiles/a.Default (release)\n";
  assert.deepEqual(firefoxDefaultProfiles(ini), ["Profiles/a.Default (release)", "Profiles/b.x"]);
});
