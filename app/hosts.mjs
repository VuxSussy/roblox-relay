export const installerHost = "setup.rbxcdn.com";

export function robloxHost(value) {
  if (typeof value !== "string" || value.length > 253) return null;
  const name = value.toLowerCase().replace(/\.$/, "");
  if (!name.split(".").every(x => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))) return null;
  if (name === "create.roblox.com") return null;
  return name === "roblox.com" || name.endsWith(".roblox.com") ||
    name === "rbxcdn.com" || name.endsWith(".rbxcdn.com") ? name : null;
}
export const pac = `function FindProxyForURL(url, host) {
  host=host.toLowerCase().replace(/\\.$/,"");
  if (host==="${installerHost}") return "DIRECT";
  if (host==="create.roblox.com" || host.length>253 || !host.split(".").every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x))) return "DIRECT";
  if (host==="roblox.com" || host.endsWith(".roblox.com") || host==="rbxcdn.com" || host.endsWith(".rbxcdn.com"))
    return "PROXY 127.0.0.1:1081";
  return "DIRECT";
}`;
