<div align="center">

# Roblox Web Relay

**Open the international Roblox website from Vietnam without a VPN.**

[![CI](https://github.com/VuxSussy/roblox-relay/actions/workflows/ci.yml/badge.svg)](https://github.com/VuxSussy/roblox-relay/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)
![Node.js](https://img.shields.io/badge/node-22.19%2B-339933)

English · [Tiếng Việt](README.vi.md)

</div>

The Roblox website is blocked in Vietnam. Roblox Web Relay solves that: it opens the international Roblox site in your browser without a VPN, by sending Roblox's web traffic through a Cloudflare Worker on your own free Cloudflare account.

## Features

- **Desktop apps for Windows and macOS.** One double-click sets up Node.js, deploys the Worker and opens Roblox. The app shows each step as it runs.
- **Works with your usual browser.** Chrome, Edge, Cốc Cốc, Brave, Opera, Vivaldi, Arc, Safari, Firefox and Zen all follow the system proxy setting by default. You don't need to quit the browser first.
- **Only Roblox goes through the relay.** `roblox.com` and `rbxcdn.com` use the relay. `create.roblox.com` and all other sites connect directly.
- **Your own Worker.** The relay runs on your Cloudflare account and checks a random key on every connection, so nobody else can use it.
- **Two run modes.** *Per session* turns the relay on only while the app is open. *Always on* starts it when you log in.
- **No admin rights.** The app changes the proxy setting for your user account only, and it refuses to overwrite a proxy that something else has set.

## How it works

```mermaid
flowchart LR
    B[Browser] -- "PAC file:<br/>Roblox hosts only" --> L["Local relay<br/>127.0.0.1:1081"]
    B -- other sites --> I((Internet))
    L -- "WebSocket<br/>+ relay key" --> W[Your Cloudflare Worker]
    W -- TCP --> R[roblox.com / rbxcdn.com]
```

The installer CDN `setup.rbxcdn.com` connects directly so large Studio and Player updates do not get cut off by the relay. Other Roblox site and asset hosts keep their existing rules.

The app points the system's automatic proxy configuration at `http://127.0.0.1:1081/roblox.pac`. That file tells the browser to send Roblox hosts to the local relay. The relay turns each HTTPS `CONNECT` into a WebSocket to your Worker, and the Worker opens the TCP connection to Roblox. TLS runs end to end between the browser and Roblox, so neither the relay nor the Worker can read the traffic.

> [!NOTE]
> The relay carries web traffic only. Roblox Player sends game data over its own UDP connections, so in-game ping and stability still depend on your ISP and the Roblox servers. If the website loads but **Play** fails, see Roblox's guide to [connection problems](https://en.help.roblox.com/hc/en-us/articles/203312880-General-Connection-Problems).

## Installation

You need a free [Cloudflare account](https://dash.cloudflare.com/sign-up) with a confirmed email address. The app's interface is in Vietnamese; the button names below give the English meaning in parentheses.

### Windows

Requires 64-bit Windows.

1. Download the project ZIP. Right-click it and choose **Extract All**. Don't run files from inside the ZIP.
2. In the extracted folder, double-click `Roblox Relay.cmd`. If SmartScreen appears, choose **More info → Run anyway**.
3. Pick a browser and click **Cài đặt và mở Roblox** (Set up and open Roblox).
4. When Cloudflare opens in your browser, sign in and click **Allow**. If you have several Cloudflare accounts, the app asks which one to use.
5. Choose a [run mode](#run-modes).

A new Worker can take one to three minutes to come online. The app waits and shows the elapsed time. Next time, open `Roblox Relay.cmd` and click **Mở Roblox** (Open Roblox).

### macOS

macOS 12 or later.

1. Download the project ZIP and double-click it to extract.
2. Double-click `Roblox Relay.command`. It installs **Roblox Relay** into `~/Applications` and opens it.
3. Follow steps 3–5 from the Windows instructions.

If macOS says it can't verify the developer, open **System Settings → Privacy & Security** and click **Open Anyway**, or run `zsh "Roblox Relay.command"` in Terminal. [Apple's instructions](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac)

After that, open Roblox Relay from Spotlight or Launchpad. You can delete the downloaded folder, since the app keeps its own copy in `~/.config/roblox-relay/app`. To update, quit the app (⌘Q), download the new version and run its `Roblox Relay.command`.

### Linux

There is no app for Linux yet. Follow the [manual setup](#manual-setup).

## Usage

| Button | What it does |
| --- | --- |
| **Mở Roblox** (Open Roblox) | Starts the relay and opens Roblox in the selected browser. |
| **Dừng** (Stop) | Stops the session and restores your proxy setting. |
| **Đổi chế độ chạy** (Change run mode) | Switches between *Per session* and *Always on* using the same Worker. |
| **Dùng Worker có sẵn...** (Use an existing Worker) | Connects to a Worker someone else deployed, using its URL and relay key. Your previous config is kept as `relay.json.bak-…`. |
| **Tắt Luôn bật** (Turn off Always on) | Removes the background relay and restores your proxy setting. |
| **Xem chi tiết** (Show details) | Shows the log. |

### Run modes

**Per session** (recommended) runs the relay only while the app is open. When you click **Stop** or close the app, the proxy setting goes back to what it was. If the app is killed or the computer loses power, the app restores the old setting the next time you open Roblox.

**Always on** starts the relay when you log in: a Startup shortcut on Windows, or the LaunchAgent `local.roblox-web-relay.background` on macOS. You can open Roblox in any browser without opening the app.

The setting the app changes:

- **Windows:** **Use setup script** in **Settings → Network & internet → Proxy**, for your account only.
- **macOS:** **Automatic proxy configuration** for each network service in **System Settings → Network → (service) → Details → Proxies**, set with `networksetup`. After the app restores it, the URL field may still show the relay's address with the option turned off.

### Browsers that skip the relay

A browser ignores the system setting in two cases:

- **A VPN or proxy extension controls its proxy**, for example Urban VPN Proxy. Many of these keep control even while the VPN is off. Disable the extension in `chrome://extensions`.
- **The browser has its own proxy setting.** In Firefox or Zen, choose **Use system proxy settings** under **Settings → Network Settings**.

When you open Roblox, the app checks Chrome, Edge, Cốc Cốc, Brave, Vivaldi, Arc, Firefox and Zen and names any browser that will skip the relay in an orange note. Reload the Roblox tab after fixing it.

### English site

Roblox picks the page language from the browser, so a Vietnamese browser is redirected to `roblox.com/vi`. The **Roblox tiếng Anh** (English Roblox) checkbox, on by default, puts English first in the browser's language list when the app launches a Chromium browser (Chrome, Edge, Cốc Cốc, Brave, Vivaldi, Arc). This only works if the browser is not already running; the app tells you when you need to quit it first. Other sites will prefer English too, and you can change the order back in `chrome://settings/languages`.

For Firefox, Zen and Safari, move English to the top of the language list yourself. Safari follows the macOS language order. If you are signed in, the language in your Roblox account settings also applies.

## Manual setup

Use this on Linux, or on macOS if you prefer the terminal. You need Node.js 22.19.0 or later with npm.

<details>
<summary><b>1. Install dependencies</b></summary>

From the repository root:

```sh
cd app
npm ci
npm test
```

</details>

<details>
<summary><b>2. Deploy the Worker</b></summary>

Skip this step if you already have a Worker URL and relay key. Your Cloudflare account needs a `workers.dev` subdomain, which you can create under **Workers & Pages**. [Cloudflare docs](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)

```sh
npx --yes wrangler@4.173.1 login
npx --yes wrangler@4.173.1 deploy --name roblox-web-relay
```

Copy the `https://roblox-web-relay.<your-subdomain>.workers.dev` URL that Wrangler prints. If the name is taken on your account, pick another and use it in step 3 as well.

</details>

<details>
<summary><b>3. Save the relay key</b></summary>

If you are using an existing Worker, put its URL and key in the `worker` and `key` fields of `~/.config/roblox-relay/relay.json`, run `chmod 600` on the file, and skip to step 4.

Otherwise, replace the URL below with yours. The command writes a random key to `~/.config/roblox-relay/relay.json` and stops if the file already exists.

```sh
node --input-type=module - 'https://roblox-web-relay.your-subdomain.workers.dev' <<'NODE'
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const worker = new URL(process.argv[2]);
if (worker.protocol !== 'https:' || !worker.hostname.endsWith('.workers.dev') ||
    worker.href !== worker.origin + '/') {
  throw new Error('Use the root HTTPS URL of a workers.dev Worker.');
}
const directory = join(homedir(), '.config', 'roblox-relay');
mkdirSync(directory, { recursive: true, mode: 0o700 });
writeFileSync(join(directory, 'relay.json'), JSON.stringify({
  worker: worker.origin,
  key: randomBytes(32).toString('hex')
}, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
NODE
```

Upload the key to Cloudflare as the `RELAY_KEY` secret. Change the Worker name if you used a different one. [How Cloudflare stores secrets](https://developers.cloudflare.com/workers/configuration/secrets/)

```sh
node -e 'const fs = require("node:fs"); const path = require("node:path"); process.stdout.write(JSON.parse(fs.readFileSync(path.join(require("node:os").homedir(), ".config/roblox-relay/relay.json"), "utf8")).key)' |
  npx --yes wrangler@4.173.1 secret put RELAY_KEY --name roblox-web-relay
```

</details>

<details>
<summary><b>4. Run the relay</b></summary>

In the `app` folder, run `npm start` and leave it running. Then point your browser at `http://127.0.0.1:1081/roblox.pac` in one of two ways:

- **System-wide:** set it as the automatic proxy configuration URL. On GNOME, that's **Settings → Network → Network Proxy → Automatic**.
- **Firefox or Zen only:** in **Settings → Network Settings**, choose **Automatic proxy configuration URL** and paste the address. [Firefox docs](https://support.mozilla.org/en-US/kb/connection-settings-firefox)

Open [roblox.com](https://www.roblox.com/). When you're done, undo the proxy setting and press **Ctrl+C**.

On macOS with Zen in `/Applications`, `./"Open Roblox in Zen.command"` opens Roblox in a separate Zen profile without touching the system setting.

</details>

## Where files are stored

| | Windows | macOS / Linux |
| --- | --- | --- |
| Worker URL and relay key | `%LOCALAPPDATA%\RobloxWebRelay\relay.json` | `~/.config/roblox-relay/relay.json` |
| Node.js (downloaded only if missing) | `%LOCALAPPDATA%\RobloxWebRelay\Node` | `~/.config/roblox-relay/Node` |
| Wrangler | `%LOCALAPPDATA%\RobloxWebRelay\wrangler-4.173.1` | `~/.config/roblox-relay/wrangler-4.173.1` |

The app downloads the [Node.js LTS release](https://nodejs.org/dist/latest-v24.x/) and checks its SHA-256 before using it.

## Troubleshooting

Check the relay while it is running. The first command should print `FindProxyForURL`. The second should print `CONNECT=200 HTTP=200`.

```sh
curl --noproxy '*' -fsS http://127.0.0.1:1081/roblox.pac
curl --noproxy '' --proxy http://127.0.0.1:1081 --max-time 20 \
  -sS -o /dev/null -w 'CONNECT=%{http_connect} HTTP=%{http_code}\n' \
  https://www.roblox.com/
```

On Windows, run these in Command Prompt instead. The second prints `Roblox OK` on success.

```bat
curl.exe --noproxy "*" -fsS http://127.0.0.1:1081/roblox.pac
curl.exe --noproxy "" --proxy http://127.0.0.1:1081 --max-time 20 -fsS -o NUL https://www.roblox.com/ && echo Roblox OK
```

| Problem | Fix |
| --- | --- |
| `Khong tim thay thu muc "app"` | You are running the file from inside the ZIP. Extract it first. |
| macOS won't open `Roblox Relay.command` | Click **Open Anyway** in **System Settings → Privacy & Security**, or run `zsh "Roblox Relay.command"`. |
| The macOS app can't find its files | Run `Roblox Relay.command` from the downloaded folder again. |
| `Relay config missing` | Click **Cài đặt và mở Roblox** in the app. For manual setup, repeat [step 3](#manual-setup). |
| A new Worker returns `404`, or the app gives up after 3 minutes | The Worker hasn't reached every Cloudflare server yet. Wait a few minutes and click **Cài đặt và mở Roblox** again; the app reuses the same Worker. |
| A shared Worker returns `404` after its key changed | Click **Dùng Worker có sẵn...** and enter the new key. |
| The app says another proxy is in use | Turn that proxy off in your system's network settings and try again. |
| One browser still can't reach Roblox | Read the orange note in the app and see [Browsers that skip the relay](#browsers-that-skip-the-relay). |
| `EADDRINUSE` or port 1081 busy | Close the other relay using port 1081 (another app window, `npm start` or `Open Roblox in Zen.command`). |
| `EBUSY`, `EPERM` or `EFTYPE` while installing Wrangler | Delete `%LOCALAPPDATA%\RobloxWebRelay\wrangler-4.173.1`, allow `%LOCALAPPDATA%\RobloxWebRelay` in your antivirus and try again. |
| `CONNECT` returns `502` | Check the Worker URL and key. If both are right, the Worker can't reach Roblox; see [Workers TCP limits](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/#considerations). |
| `CONNECT` is `200` but `HTTP` isn't | The tunnel works. The HTTP status and body show what Roblox returned. |

## Contributing

Bug reports and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to run the tests and what to check before sending a change.

## License

[MIT](LICENSE)
