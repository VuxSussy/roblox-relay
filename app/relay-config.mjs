import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const relayConfigDirectory = process.platform === "win32"
  ? join(process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local"), "RobloxWebRelay")
  : join(homedir(), ".config", "roblox-relay");

export const relayConfigPath = join(relayConfigDirectory, "relay.json");

export function readRelayConfig() {
  try {
    return JSON.parse(readFileSync(relayConfigPath, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    try {
      return JSON.parse(readFileSync(new URL("./relay.private.json", import.meta.url), "utf8"));
    } catch (legacyError) {
      if (legacyError.code !== "ENOENT") throw legacyError;
      throw new Error("Relay config missing. Follow the setup steps in README.md.");
    }
  }
}
