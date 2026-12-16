<div align="center">

# Roblox Web Relay

**Mở trang Roblox quốc tế ở Việt Nam mà không cần VPN.**

[![CI](https://github.com/VuxSussy/roblox-relay/actions/workflows/ci.yml/badge.svg)](https://github.com/VuxSussy/roblox-relay/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Platforms](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)
![Node.js](https://img.shields.io/badge/node-22.19%2B-339933)

[English](README.md) · Tiếng Việt

</div>

Trang web Roblox đã bị chặn ở Việt Nam. Roblox Web Relay giải quyết việc đó: nó mở trang Roblox quốc tế trong trình duyệt của bạn mà không cần VPN, bằng cách chuyển lưu lượng web của Roblox qua một Cloudflare Worker trên tài khoản Cloudflare miễn phí của chính bạn.

## Tính năng

- **App cho Windows và macOS.** Nhấp đúp một lần là app chuẩn bị Node.js, triển khai Worker và mở Roblox. App hiện từng bước trong lúc chạy.
- **Dùng trình duyệt quen thuộc của bạn.** Chrome, Edge, Cốc Cốc, Brave, Opera, Vivaldi, Arc, Safari, Firefox và Zen đều theo cài đặt proxy của hệ thống theo mặc định. Không cần thoát trình duyệt trước.
- **Chỉ Roblox đi qua relay.** `roblox.com` và `rbxcdn.com` dùng relay. `create.roblox.com` và mọi trang khác kết nối trực tiếp.
- **Worker của riêng bạn.** Relay chạy trên tài khoản Cloudflare của bạn và kiểm tra một khóa ngẫu nhiên ở mọi kết nối, nên người khác không dùng được.
- **Hai chế độ chạy.** *Theo phiên* chỉ bật relay khi app đang mở. *Luôn bật* tự chạy relay khi bạn đăng nhập.
- **Không cần quyền quản trị.** App chỉ đổi cài đặt proxy của tài khoản bạn, và không ghi đè proxy do chương trình khác đặt.

## Cách hoạt động

```mermaid
flowchart LR
    B[Trình duyệt] -- "Tệp PAC:<br/>chỉ tên miền Roblox" --> L["Relay trên máy<br/>127.0.0.1:1081"]
    B -- các trang khác --> I((Internet))
    L -- "WebSocket<br/>+ khóa relay" --> W[Cloudflare Worker của bạn]
    W -- TCP --> R[roblox.com / rbxcdn.com]
```

Máy chủ tải bộ cài `setup.rbxcdn.com` kết nối trực tiếp để các bản cập nhật lớn của Studio và Player không bị ngắt qua relay. Các tên miền web và nội dung khác của Roblox giữ nguyên quy tắc.

App trỏ cấu hình proxy tự động của hệ thống tới `http://127.0.0.1:1081/roblox.pac`. Tệp này bảo trình duyệt gửi các tên miền Roblox tới relay trên máy. Relay chuyển mỗi kết nối HTTPS `CONNECT` thành một WebSocket tới Worker của bạn, và Worker mở kết nối TCP tới Roblox. TLS chạy thẳng giữa trình duyệt và Roblox, nên cả relay lẫn Worker đều không đọc được nội dung.

> [!NOTE]
> Relay chỉ chuyển lưu lượng web. Roblox Player gửi dữ liệu trong game qua kết nối UDP riêng, nên ping và độ ổn định khi chơi vẫn phụ thuộc vào nhà mạng và máy chủ Roblox. Nếu trang web tải được mà bấm **Play** vẫn lỗi, xem hướng dẫn của Roblox về [lỗi kết nối](https://en.help.roblox.com/hc/en-us/articles/203312880-General-Connection-Problems).

## Cài đặt

Bạn cần một [tài khoản Cloudflare](https://dash.cloudflare.com/sign-up) miễn phí đã xác nhận email.

### Windows

Cần Windows 64-bit.

1. Tải ZIP của dự án. Chuột phải vào tệp và chọn **Giải nén tất cả** (Extract All). Đừng chạy tệp ngay bên trong ZIP.
2. Trong thư mục vừa giải nén, nhấp đúp `Roblox Relay.cmd`. Nếu SmartScreen hiện ra, chọn **More info → Run anyway**.
3. Chọn trình duyệt rồi bấm **Cài đặt và mở Roblox**.
4. Khi trình duyệt mở trang Cloudflare, đăng nhập rồi bấm **Allow**. Nếu bạn có nhiều tài khoản Cloudflare, app sẽ hỏi dùng tài khoản nào.
5. Chọn một [chế độ chạy](#chế-độ-chạy).

Worker mới có thể mất một đến ba phút mới hoạt động. App tự chờ và hiện thời gian đã chờ. Lần sau, mở `Roblox Relay.cmd` và bấm **Mở Roblox**.

### macOS

Cần macOS 12 trở lên.

1. Tải ZIP của dự án và nhấp đúp để giải nén.
2. Nhấp đúp `Roblox Relay.command`. Tệp này cài **Roblox Relay** vào `~/Applications` rồi mở app.
3. Làm tiếp bước 3–5 của phần Windows.

Nếu macOS báo không kiểm tra được nhà phát triển, mở **Cài đặt hệ thống → Quyền riêng tư & Bảo mật** và bấm **Vẫn mở** (Open Anyway), hoặc chạy `zsh "Roblox Relay.command"` trong Terminal. [Hướng dẫn của Apple](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac)

Sau đó, mở Roblox Relay bằng Spotlight hoặc Launchpad. Bạn có thể xóa thư mục đã tải về, vì app giữ bản sao riêng trong `~/.config/roblox-relay/app`. Để cập nhật, thoát app (⌘Q), tải bản mới rồi chạy `Roblox Relay.command` của bản đó.

### Linux

Linux chưa có app. Làm theo phần [cài thủ công](#cài-thủ-công).

## Sử dụng

| Nút | Tác dụng |
| --- | --- |
| **Mở Roblox** | Chạy relay và mở Roblox trong trình duyệt đã chọn. |
| **Dừng** | Dừng phiên và khôi phục cài đặt proxy. |
| **Đổi chế độ chạy** | Chuyển giữa *Theo phiên* và *Luôn bật*, vẫn dùng Worker cũ. |
| **Dùng Worker có sẵn...** | Kết nối tới Worker do người khác triển khai, bằng địa chỉ và khóa relay của Worker đó. Cấu hình cũ được giữ lại thành `relay.json.bak-…`. |
| **Tắt Luôn bật** | Gỡ relay chạy nền và khôi phục cài đặt proxy. |
| **Xem chi tiết** | Hiện nhật ký. |

### Chế độ chạy

**Theo phiên** (khuyên dùng) chỉ chạy relay khi app đang mở. Khi bạn bấm **Dừng** hoặc đóng app, cài đặt proxy trở lại như cũ. Nếu app bị buộc tắt hoặc máy mất điện, lần sau mở Roblox app sẽ khôi phục cài đặt cũ.

**Luôn bật** chạy relay khi bạn đăng nhập: bằng lối tắt trong thư mục Startup trên Windows, hoặc LaunchAgent `local.roblox-web-relay.background` trên macOS. Bạn mở Roblox trong trình duyệt mà không cần mở app.

Cài đặt mà app thay đổi:

- **Windows:** **Use setup script** trong **Settings → Network & internet → Proxy**, chỉ cho tài khoản của bạn.
- **macOS:** **Cấu hình proxy tự động** của từng kết nối mạng trong **Cài đặt hệ thống → Mạng → (kết nối) → Chi tiết → Proxy**, đổi bằng `networksetup`. Sau khi app khôi phục, ô địa chỉ có thể vẫn ghi địa chỉ của relay nhưng mục này đã tắt.

### Trình duyệt không đi qua relay

Trình duyệt bỏ qua cài đặt của hệ thống trong hai trường hợp:

- **Một tiện ích VPN hoặc proxy đang điều khiển proxy của trình duyệt**, ví dụ Urban VPN Proxy. Nhiều tiện ích loại này vẫn giữ quyền đó cả khi đã tắt VPN. Tắt tiện ích trong `chrome://extensions`.
- **Trình duyệt có cài đặt proxy riêng.** Trong Firefox hoặc Zen, chọn **Use system proxy settings** trong **Settings → Network Settings**.

Khi mở Roblox, app kiểm tra Chrome, Edge, Cốc Cốc, Brave, Vivaldi, Arc, Firefox và Zen, rồi ghi tên trình duyệt nào sẽ không đi qua relay trong một thông báo màu cam. Sửa xong thì tải lại trang Roblox.

### Roblox tiếng Anh

Roblox chọn ngôn ngữ trang theo trình duyệt, nên trình duyệt tiếng Việt sẽ bị chuyển sang `roblox.com/vi`. Ô **Roblox tiếng Anh** (bật sẵn) đưa tiếng Anh lên đầu danh sách ngôn ngữ khi app mở một trình duyệt nhân Chromium (Chrome, Edge, Cốc Cốc, Brave, Vivaldi, Arc). Việc này chỉ có tác dụng khi trình duyệt chưa mở; app sẽ nhắc nếu bạn cần thoát trình duyệt trước. Các trang khác cũng sẽ ưu tiên tiếng Anh, và bạn có thể đổi lại thứ tự trong `chrome://settings/languages`.

Với Firefox, Zen và Safari, hãy tự đưa tiếng Anh lên đầu danh sách ngôn ngữ. Safari theo thứ tự ngôn ngữ của macOS. Nếu đã đăng nhập, ngôn ngữ trong cài đặt tài khoản Roblox cũng có tác dụng.

## Cài thủ công

Dùng cách này trên Linux, hoặc trên macOS nếu bạn thích dùng Terminal. Cần Node.js 22.19.0 trở lên kèm npm.

<details>
<summary><b>1. Cài các gói cần dùng</b></summary>

Từ thư mục gốc của repo:

```sh
cd app
npm ci
npm test
```

</details>

<details>
<summary><b>2. Triển khai Worker</b></summary>

Bỏ qua bước này nếu bạn đã có địa chỉ Worker và khóa relay. Tài khoản Cloudflare cần có tên miền phụ `workers.dev`, tạo trong **Workers & Pages**. [Tài liệu của Cloudflare](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)

```sh
npx --yes wrangler@4.173.1 login
npx --yes wrangler@4.173.1 deploy --name roblox-web-relay
```

Sao chép địa chỉ `https://roblox-web-relay.<tên-miền-phụ>.workers.dev` mà Wrangler in ra. Nếu tên này đã được dùng trên tài khoản của bạn, chọn tên khác và dùng tên đó ở bước 3.

</details>

<details>
<summary><b>3. Lưu khóa relay</b></summary>

Nếu dùng Worker có sẵn, ghi địa chỉ và khóa vào hai trường `worker` và `key` của `~/.config/roblox-relay/relay.json`, chạy `chmod 600` cho tệp đó rồi chuyển sang bước 4.

Nếu không, thay địa chỉ bên dưới bằng địa chỉ của bạn. Lệnh ghi một khóa ngẫu nhiên vào `~/.config/roblox-relay/relay.json` và dừng lại nếu tệp đã tồn tại.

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

Gửi khóa lên Cloudflare dưới tên secret `RELAY_KEY`. Đổi tên Worker trong lệnh nếu bạn đã dùng tên khác. [Cách Cloudflare lưu secret](https://developers.cloudflare.com/workers/configuration/secrets/)

```sh
node -e 'const fs = require("node:fs"); const path = require("node:path"); process.stdout.write(JSON.parse(fs.readFileSync(path.join(require("node:os").homedir(), ".config/roblox-relay/relay.json"), "utf8")).key)' |
  npx --yes wrangler@4.173.1 secret put RELAY_KEY --name roblox-web-relay
```

</details>

<details>
<summary><b>4. Chạy relay</b></summary>

Trong thư mục `app`, chạy `npm start` và để nó chạy. Rồi trỏ trình duyệt tới `http://127.0.0.1:1081/roblox.pac` theo một trong hai cách:

- **Cho cả hệ thống:** đặt địa chỉ này làm cấu hình proxy tự động. Trên GNOME: **Settings → Network → Network Proxy → Automatic**.
- **Chỉ cho Firefox hoặc Zen:** trong **Settings → Network Settings**, chọn **Automatic proxy configuration URL** và dán địa chỉ vào. [Tài liệu của Firefox](https://support.mozilla.org/en-US/kb/connection-settings-firefox)

Mở [roblox.com](https://www.roblox.com/). Khi dùng xong, trả lại cài đặt proxy rồi nhấn **Ctrl+C**.

Trên macOS, nếu Zen nằm trong `/Applications`, chạy `./"Open Roblox in Zen.command"` để mở Roblox trong một hồ sơ Zen riêng mà không đổi cài đặt của hệ thống.

</details>

## Nơi lưu tệp

| | Windows | macOS / Linux |
| --- | --- | --- |
| Địa chỉ Worker và khóa relay | `%LOCALAPPDATA%\RobloxWebRelay\relay.json` | `~/.config/roblox-relay/relay.json` |
| Node.js (chỉ tải khi máy chưa có) | `%LOCALAPPDATA%\RobloxWebRelay\Node` | `~/.config/roblox-relay/Node` |
| Wrangler | `%LOCALAPPDATA%\RobloxWebRelay\wrangler-4.173.1` | `~/.config/roblox-relay/wrangler-4.173.1` |

App tải [bản Node.js LTS](https://nodejs.org/dist/latest-v24.x/) và kiểm tra SHA-256 trước khi dùng.

## Xử lý lỗi

Kiểm tra relay trong lúc nó đang chạy. Lệnh đầu phải in `FindProxyForURL`. Lệnh sau phải in `CONNECT=200 HTTP=200`.

```sh
curl --noproxy '*' -fsS http://127.0.0.1:1081/roblox.pac
curl --noproxy '' --proxy http://127.0.0.1:1081 --max-time 20 \
  -sS -o /dev/null -w 'CONNECT=%{http_connect} HTTP=%{http_code}\n' \
  https://www.roblox.com/
```

Trên Windows, chạy các lệnh dưới đây trong Command Prompt. Lệnh sau in `Roblox OK` nếu thành công.

```bat
curl.exe --noproxy "*" -fsS http://127.0.0.1:1081/roblox.pac
curl.exe --noproxy "" --proxy http://127.0.0.1:1081 --max-time 20 -fsS -o NUL https://www.roblox.com/ && echo Roblox OK
```

| Lỗi | Cách sửa |
| --- | --- |
| `Khong tim thay thu muc "app"` | Bạn đang chạy tệp bên trong ZIP. Giải nén trước. |
| macOS không cho mở `Roblox Relay.command` | Bấm **Vẫn mở** trong **Cài đặt hệ thống → Quyền riêng tư & Bảo mật**, hoặc chạy `zsh "Roblox Relay.command"`. |
| App macOS không tìm thấy các tệp của nó | Chạy lại `Roblox Relay.command` trong thư mục đã tải về. |
| `Relay config missing` | Bấm **Cài đặt và mở Roblox** trong app. Nếu cài thủ công, làm lại [bước 3](#cài-thủ-công). |
| Worker mới trả `404`, hoặc app bỏ cuộc sau 3 phút | Worker chưa tới hết các máy chủ Cloudflare. Chờ vài phút rồi bấm lại **Cài đặt và mở Roblox**; app dùng lại Worker cũ. |
| Worker dùng chung trả `404` sau khi đổi khóa | Bấm **Dùng Worker có sẵn...** và nhập khóa mới. |
| App báo đang có proxy khác | Tắt proxy đó trong cài đặt mạng của hệ thống rồi thử lại. |
| Một trình duyệt vẫn không vào được Roblox | Đọc thông báo màu cam trong app và xem [Trình duyệt không đi qua relay](#trình-duyệt-không-đi-qua-relay). |
| `EADDRINUSE` hoặc cổng 1081 đang bận | Đóng relay khác đang dùng cổng 1081 (một cửa sổ app khác, `npm start` hoặc `Open Roblox in Zen.command`). |
| `EBUSY`, `EPERM` hoặc `EFTYPE` khi cài Wrangler | Xóa `%LOCALAPPDATA%\RobloxWebRelay\wrangler-4.173.1`, cho phép `%LOCALAPPDATA%\RobloxWebRelay` trong phần mềm diệt virus rồi thử lại. |
| `CONNECT` trả `502` | Kiểm tra địa chỉ Worker và khóa. Nếu cả hai đều đúng, Worker không kết nối được tới Roblox; xem [giới hạn TCP của Workers](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/#considerations). |
| `CONNECT` là `200` nhưng `HTTP` thì không | Đường hầm đã thông. Mã HTTP và nội dung phản hồi cho biết Roblox trả về gì. |

## Đóng góp

Chào đón mọi báo lỗi và pull request. [CONTRIBUTING.vi.md](CONTRIBUTING.vi.md) hướng dẫn cách chạy test và những gì cần kiểm tra trước khi gửi thay đổi.

## Giấy phép

[MIT](LICENSE)
