import assert from "node:assert/strict";
import { test } from "node:test";
import { agentPlist, conflictMessage, pacUrl, parseAutoProxy, parseEnabled, parseServices } from "./system-macos.mjs";

test("reads networksetup output", () => {
  assert.deepEqual(parseServices("An asterisk (*) denotes that a network service is disabled.\nThunderbolt Bridge\n*Ethernet\nWi-Fi\n\n"),
    ["Thunderbolt Bridge", "Wi-Fi"]);
  assert.deepEqual(parseAutoProxy("URL: (null)\nEnabled: No\n"), { url: null, enabled: false });
  assert.deepEqual(parseAutoProxy("URL: " + pacUrl + "\nEnabled: Yes\n"), { url: pacUrl, enabled: true });
  assert.equal(parseEnabled("Enabled: Yes\nServer: 127.0.0.1\nPort: 8080\n"), true);
  assert.equal(parseEnabled("Enabled: No\nServer: 127.0.0.1\nPort: 8080\nAuthenticated Proxy Enabled: 0\n"), false);
});

test("refuses to replace another proxy", () => {
  const off = { url: null, enabled: false };
  assert.equal(conflictMessage("Wi-Fi", { auto: off, other: false }), null);
  // The relay's own setting, on or off, is not a conflict.
  assert.equal(conflictMessage("Wi-Fi", { auto: { url: pacUrl, enabled: true }, other: false }), null);
  assert.equal(conflictMessage("Wi-Fi", { auto: { url: "http://example.test/x.pac", enabled: false }, other: false }), null);
  assert.match(conflictMessage("Wi-Fi", { auto: { url: "http://example.test/x.pac", enabled: true }, other: false }), /Wi-Fi/);
  assert.match(conflictMessage("Wi-Fi", { auto: off, other: true }), /máy chủ proxy khác/);
});

test("LaunchAgent escapes its arguments", () => {
  const plist = agentPlist("/Users/a&b/node", "0123456789abcdef0123456789abcdef");
  assert.match(plist, /<string>\/Users\/a&amp;b\/node<\/string>/);
  assert.match(plist, /<string>--background<\/string>\n    <string>0123456789abcdef0123456789abcdef<\/string>/);
  assert.match(plist, /<key>SuccessfulExit<\/key>\n    <false\/>/);
});
