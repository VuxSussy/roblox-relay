# Contributing to Roblox Web Relay

English · [Tiếng Việt](CONTRIBUTING.vi.md)

Thanks for helping out. All changes come in as pull requests against `main`. The `main` branch is protected: nobody can push to it directly, and a pull request can only be merged once CI passes.

## Bugs and ideas

- To report a bug, open a [new issue](../../issues/new/choose) and pick **Báo lỗi** (Bug report). Attach a screenshot of the app window and the log from **Xem chi tiết** (Show details).
- **Never paste your relay key** (a 64-character string) or the contents of `relay.json` into an issue. Anyone with the key can use your Worker.
- For larger changes, such as a new feature, a different way of running *Always on* or a UI redesign, open an issue to discuss it before writing code.

## Project layout

| Path | Purpose |
| --- | --- |
| `Roblox Relay.cmd` | Opens the Windows app (`app/gui.ps1`). |
| `Roblox Relay.command` | Builds `~/Applications/Roblox Relay.app` from `app/macos-gui.js` with `osacompile`, copies the app files to `~/.config/roblox-relay/app` and opens the app. |
| `app/gui.ps1` | Windows UI (WinForms). Runs `windows-bootstrap.ps1`, then `relay-app.mjs --gui`, and shows progress. |
| `app/macos-gui.js` | macOS UI (Cocoa through JavaScript for Automation, no Xcode needed). Runs `macos-bootstrap.sh`, then `relay-app.mjs --gui`, like `gui.ps1`. |
| `app/windows-bootstrap.ps1`, `app/macos-bootstrap.sh` | Find or download Node.js. |
| `app/relay-app.mjs` | Shared app logic: Wrangler, Cloudflare login, Worker deployment, run mode, system proxy, opening the browser. |
| `app/browser-proxy.mjs` | Finds browsers that skip the system proxy (a VPN/proxy extension in Chromium, a proxy of their own in Firefox/Zen) so the app can warn about them. |
| `app/system-windows.mjs`, `app/system-macos.mjs` | Per-OS parts: the system proxy setting (*Per session* and *Always on*), the background relay, opening the browser. |
| `app/windows-persistence.ps1` | Windows: changes the proxy setting (`SessionOn`/`SessionOff` for *Per session*), runs the background relay and the Startup shortcut for *Always on*. |
| `app/bridge.mjs` | The local relay: serves the PAC file and forwards CONNECT requests over WebSocket to the Worker. |
| `app/worker.mjs` | The Cloudflare Worker: opens the TCP connection to Roblox. |
| `app/hosts.mjs` | The hosts that go through the relay, shared by the Worker, the relay and the PAC file. |

### Protocol between the app and Node

With `--gui`, `relay-app.mjs` prints `@@relay {json}` lines on stdout:

- `{"type":"step","id":"deps|wrangler|cloudflare|deploy|mode|browser","state":"active|wait|running|done|skip|error","detail":"...","note":"..."}`. `note` is optional; the app appends it to the status message.
- `{"type":"info","text":"..."}`, `{"type":"error","text":"..."}`, `{"type":"done","text":"..."}`
- `{"type":"ask","kind":"mode|account|join", ...}`. The app answers with one JSON line on stdin: `{"value": ...}` or `{"cancel": true}`.
- The app sends `{"stop": true}` on stdin to stop. In a *Per session* run, the relay restores the proxy setting and exits. It does the same when stdin closes because the app quit. The app only kills the process if it is still running after 6 seconds.

Command line: `relay-app.mjs open|setup|join|disable [--browser=<default or path to .exe/.app>] [--browser-name=<name>] [--keep-language] [--gui]`.

All other output (npm, Wrangler) goes to the app's log.

## Building and testing

You need Node.js 22.19.0 or later.

```sh
cd app
npm ci
npm test
node --check relay-app.mjs
```

Test Windows changes (the app, `.cmd` and `.ps1` files) on a real Windows 10/11 machine or a VM. On macOS, run `zsh "Roblox Relay.command"`. When working on the UI you can skip the install and run `ROBLOX_RELAY_APP_DIR="$PWD" osascript -l JavaScript macos-gui.js` from the `app` folder.

In the pull request, list what you tested: first-time setup, *Per session* (open Roblox in a few browsers, then stop and check that the proxy setting was restored), *Always on*, turning *Always on* off, and using an existing Worker.

## File rules (checked by CI)

- **`.ps1` files with Vietnamese text must be saved as UTF-8 with BOM.** Windows PowerShell 5.1 reads files without a BOM in the ANSI code page, which garbles Vietnamese. ASCII-only `.ps1` files don't need a BOM.
- **`.cmd` files must be ASCII with CRLF line endings.** Write their messages in Vietnamese without diacritics.
- `.gitattributes` marks `.cmd` and `.ps1` as `-text` so Git leaves their line endings alone. Keep the existing line endings when you edit them.
- `.command` and `.sh` files use LF line endings and must stay executable (`chmod +x`).
- `macos-gui.js` runs under JavaScript for Automation. Use `ObjC.import` and the `$` bridge; there is no `require` and no Node API. CI checks its syntax with `osacompile`.
- Strings sent from PowerShell to Node over stdin must be ASCII. The app already escapes other characters as `\uXXXX`.
- Background processes (the *Always on* relay) must not inherit the parent's stdout/stderr, or the app waits forever.

## Pull requests

1. Fork the repo and create a branch from `main`, for example `fix/short-name`.
2. Keep each pull request to one change. Describe briefly what you changed, why, and how you tested it.
3. Wait for CI and a review from the maintainer, who may ask for changes.

By opening a pull request, you agree to release your contribution under the project's [MIT license](LICENSE).
