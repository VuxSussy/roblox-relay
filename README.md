# Roblox Web Relay

Mở trang Roblox quốc tế bằng trình duyệt mà không cần cài hay bật VPN. Roblox Web Relay chuyển tiếp kết nối qua Cloudflare Workers.

Các phép đo trên mạng Viettel và FPT Telecom ghi nhận `www.roblox.com` bị chặn. Tại Việt Nam, Roblox cũng có bản phát hành chính thức của VNG. [Kết quả đo theo nhà mạng](https://vpnalert.com/tools/censorship-monitor/vietnam/roblox/), [Hỗ trợ Roblox - VNG](https://en.help.roblox.com/hc/vi/articles/27349697955220-C%C3%A2u-h%E1%BB%8Fi-th%C6%B0%E1%BB%9Dng-g%E1%BA%B7p-Roblox-Ph%C3%A1t-h%C3%A0nh-ch%C3%ADnh-th%E1%BB%A9c-VNG)

## Tốc độ khi mở web và khi chơi

- **Tải trang Roblox.** Kết nối HTTPS tới `roblox.com` và `rbxcdn.com` đi từ trình duyệt qua relay trên máy bạn, rồi tới Cloudflare Worker. Các trang khác, kể cả `create.roblox.com`, vẫn kết nối trực tiếp. Trang Roblox tải nhanh hay chậm tùy vào cả hai chặng từ máy bạn tới Cloudflare và từ Cloudflare tới Roblox.
- **Vào game.** Relay chỉ chuyển tiếp kết nối web qua TCP. Roblox Player dùng đường mạng riêng để gửi dữ liệu trong game qua UDP. Ping và độ ổn định trong game vẫn phụ thuộc vào nhà mạng, chất lượng kết nối của bạn và máy chủ Roblox. [Hướng dẫn kết nối của Roblox](https://en.help.roblox.com/hc/en-us/articles/203312880-General-Connection-Problems)

Nếu trang Roblox đã tải mà bấm **Play** vẫn báo lỗi, hãy kiểm tra kết nối của Roblox Player. Các lệnh ở cuối trang chỉ kiểm tra đường tới trang web qua relay.

## Google Chrome trên Windows

1. Tạo tài khoản Cloudflare và xác nhận email nếu Cloudflare yêu cầu. [Đăng ký Cloudflare](https://dash.cloudflare.com/sign-up)
2. Tải và giải nén toàn bộ dự án rồi nhấp đúp `Open Roblox.cmd`. Relay sẽ tự cài ở lần chạy đầu.
3. Đăng nhập trên trang Cloudflare vừa mở và bấm **Allow**. Nếu bạn quản lý nhiều tài khoản Cloudflare, chọn tài khoản sẽ dùng cho relay.
4. Chọn **Theo phiên** hoặc **Luôn bật**. Nếu dùng **Theo phiên**, hãy lưu công việc rồi thoát hẳn Chrome khi thấy lời nhắc. Roblox sẽ mở trong hồ sơ Chrome bạn dùng gần nhất.

Lần sau, nếu dùng **Theo phiên**, nhấp đúp lại `Open Roblox.cmd` và để cửa sổ lệnh mở khi dùng relay. Với **Luôn bật**, mở Chrome như thường lệ rồi vào Roblox. [Cách Chrome nhận tùy chọn khi khởi động](https://www.chromium.org/developers/how-tos/run-chromium-with-flags/#windows)

## Microsoft Edge trên Windows

1. Tạo tài khoản Cloudflare, rồi tải và giải nén toàn bộ dự án. [Đăng ký Cloudflare](https://dash.cloudflare.com/sign-up)
2. Nhấp đúp `Open Roblox in Edge.cmd` để cài relay lần đầu.
3. Đăng nhập Cloudflare và bấm **Allow**. Chọn **Theo phiên** hoặc **Luôn bật**. Nếu dùng **Theo phiên**, hãy lưu công việc rồi thoát hẳn Edge khi thấy lời nhắc. Roblox sẽ mở trong hồ sơ Edge bạn dùng gần nhất.

Lần sau, nếu dùng **Theo phiên**, nhấp đúp lại `Open Roblox in Edge.cmd` và để cửa sổ lệnh mở khi dùng relay. Với **Luôn bật**, mở Edge như thường lệ rồi vào Roblox.

Nếu đã đóng hết cửa sổ Edge mà relay vẫn đợi, vào `edge://settings/system` để kiểm tra **Startup boost** và tùy chọn chạy ứng dụng nền. [Hướng dẫn của Microsoft](https://support.microsoft.com/en-us/edge/get-help-with-startup-boost)

## Firefox trên macOS hoặc Linux

1. Làm theo mục [Chuẩn bị relay trên macOS hoặc Linux](#chuẩn-bị-relay-trên-macos-hoặc-linux), rồi chạy `npm start` trong thư mục `app`.
2. Mở **Settings** trong hồ sơ Firefox đang dùng và tìm **Proxy Settings** hoặc **Network Settings**. Chọn **Automatic proxy configuration URL**, dán `http://127.0.0.1:1081/roblox.pac` rồi lưu. [Hướng dẫn của Firefox](https://support.mozilla.org/en-US/kb/connection-settings-firefox)
3. Mở [Roblox](https://www.roblox.com/) bằng Firefox và giữ Terminal mở. Khi dùng xong, khôi phục cài đặt proxy rồi nhấn **Ctrl+C** trong Terminal.

## Zen Browser trên macOS hoặc Linux

1. Làm theo mục [Chuẩn bị relay trên macOS hoặc Linux](#chuẩn-bị-relay-trên-macos-hoặc-linux), rồi chạy `npm start` trong thư mục `app`.
2. Trong hồ sơ Zen đang dùng, mở `about:preferences` và tìm **Proxy Settings** hoặc **Network Settings**. Chọn **Automatic proxy configuration URL**, dán `http://127.0.0.1:1081/roblox.pac` rồi lưu.
3. Mở [Roblox](https://www.roblox.com/) bằng Zen và giữ Terminal mở. Khi dùng xong, khôi phục cài đặt proxy rồi nhấn **Ctrl+C** trong Terminal.

Nếu Zen được cài trong `/Applications` trên macOS, bạn cũng có thể chạy `./"Open Roblox in Zen.command"` trong thư mục `app` để mở Roblox bằng một hồ sơ Zen riêng.

## Thiết lập relay trên Windows

Relay hỗ trợ Windows 64-bit với Chrome hoặc Edge. Trong lần chạy đầu, tệp mở Roblox sẽ cài Node.js nếu máy chưa có bản phù hợp, rồi tải các gói cần dùng. Nếu tài khoản Cloudflare chưa có tên miền phụ `workers.dev`, relay sẽ đăng ký tên miền phụ trước khi tạo khóa và triển khai Worker. Tệp `%LOCALAPPDATA%\RobloxWebRelay\relay.json` lưu địa chỉ Worker và khóa relay bên ngoài thư mục dự án. [Bản Node.js hỗ trợ dài hạn](https://nodejs.org/dist/latest-v24.x/), [Tên miền phụ workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)

Nếu đã có Worker, mở Command Prompt trong thư mục dự án, chạy `"Setup Roblox Relay.cmd" join` rồi nhập địa chỉ Worker và khóa relay. Để mở bằng Edge, dùng `"Setup Roblox Relay.cmd" join edge`.

### Bật hoặc tắt relay tự chạy

**Theo phiên** là lựa chọn mặc định khi cài lần đầu. Relay chạy cùng cửa sổ lệnh và dừng khi bạn thoát trình duyệt.

Với **Luôn bật**, relay tự chạy khi bạn đăng nhập Windows. Cài đặt proxy áp dụng cho mọi hồ sơ của Chrome hoặc Edge đã chọn trong tài khoản Windows của bạn. Trình duyệt có thể báo rằng nó đang được quản lý. Nếu trình duyệt đã có chính sách proxy, tệp cài đặt sẽ giữ nguyên chính sách đó. [Chính sách proxy của Chrome](https://chromeenterprise.google/policies/#ProxySettings), [Chính sách proxy của Edge](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-policies/proxysettings)

Để tắt **Luôn bật**, nhấp đúp `Disable Roblox Relay.cmd` rồi mở lại trình duyệt. Muốn đổi chế độ sau khi cài, mở `Setup Roblox Relay.cmd`. Với Edge, dùng `"Setup Roblox Relay.cmd" edge` trong Command Prompt. Khi đổi chế độ, bạn vẫn dùng Worker đã cài.

## Chuẩn bị relay trên macOS hoặc Linux

### 1. Cài các gói cần thiết

Cài Node.js **22.19.0 trở lên** có kèm npm. Nếu bạn định tạo Worker mới, hãy đăng nhập Cloudflare và đảm bảo tài khoản đã có tên miền phụ `workers.dev` trong **Workers & Pages**. [Hướng dẫn của Cloudflare](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)

Mở Terminal trong thư mục chứa `README.md` và chạy các lệnh dưới đây. Giữ Terminal ở thư mục `app` cho các bước tiếp theo.

```sh
cd app
node --version
npm ci
npm test
```

### 2. Triển khai Worker

Nếu đã có địa chỉ Worker và khóa relay, chuyển thẳng đến bước 3.

Chạy lệnh đầu tiên và bấm **Allow** trong trình duyệt, rồi chạy lệnh thứ hai. Nếu tên `roblox-web-relay` đã được dùng trên tài khoản của bạn, chọn tên khác cho cả lệnh triển khai và lệnh lưu khóa ở bước 3.

```sh
npx --yes wrangler@4.173.1 login
npx --yes wrangler@4.173.1 deploy --name roblox-web-relay
```

Sao chép địa chỉ HTTPS mà Wrangler in ra sau khi triển khai. Địa chỉ có dạng `https://roblox-web-relay.ten-mien-phu-cua-ban.workers.dev`. [Lệnh đăng nhập Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/general/#login)

### 3. Lưu khóa relay

Nếu dùng Worker có sẵn, lưu địa chỉ và khóa vào hai trường `worker` và `key` trong tệp `~/.config/roblox-relay/relay.json`. Chạy `chmod 600 ~/.config/roblox-relay/relay.json` rồi quay lại hướng dẫn dành cho trình duyệt của bạn.

Nếu vừa tạo Worker mới, thay địa chỉ mẫu ở dòng đầu bằng địa chỉ bạn vừa sao chép. Lệnh sẽ tạo một khóa ngẫu nhiên và lưu vào cùng tệp `~/.config/roblox-relay/relay.json`. Nếu tệp đã tồn tại, lệnh sẽ dừng để bạn giữ được cấu hình cũ.

```sh
node --input-type=module - 'https://roblox-web-relay.ten-mien-phu-cua-ban.workers.dev' <<'NODE'
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const worker = new URL(process.argv[2]);
if (worker.protocol !== 'https:' || !worker.hostname.endsWith('.workers.dev') ||
    worker.href !== worker.origin + '/') {
  throw new Error('Hãy dùng URL HTTPS gốc của Worker trên workers.dev.');
}
const directory = join(homedir(), '.config', 'roblox-relay');
mkdirSync(directory, { recursive: true, mode: 0o700 });
writeFileSync(join(directory, 'relay.json'), JSON.stringify({
  worker: worker.origin,
  key: randomBytes(32).toString('hex')
}, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
NODE
```

Chạy lệnh dưới đây để gửi khóa vừa tạo lên Cloudflare dưới tên `RELAY_KEY`. Nếu bạn đặt tên Worker khác ở bước 2, hãy sửa tên trong lệnh cho khớp. [Cách Cloudflare lưu khóa](https://developers.cloudflare.com/workers/configuration/secrets/)

```sh
node -e 'const fs = require("node:fs"); const path = require("node:path"); process.stdout.write(JSON.parse(fs.readFileSync(path.join(require("node:os").homedir(), ".config/roblox-relay/relay.json"), "utf8")).key)' |
  npx --yes wrangler@4.173.1 secret put RELAY_KEY --name roblox-web-relay
```

Sau đó quay lại hướng dẫn dành cho [Firefox](#firefox-trên-macos-hoặc-linux) hoặc [Zen Browser](#zen-browser-trên-macos-hoặc-linux).

## Kiểm tra và xử lý lỗi

**Windows.** Giữ relay chạy và mở thêm một cửa sổ Command Prompt. Lệnh đầu kiểm tra tệp cấu hình proxy. Lệnh sau in `Roblox OK` nếu máy chủ Roblox trả về mã HTTP dưới 400 qua proxy.

```bat
curl.exe --noproxy "*" -fsS http://127.0.0.1:1081/roblox.pac
curl.exe --noproxy "" --proxy http://127.0.0.1:1081 --max-time 20 -fsS -o NUL https://www.roblox.com/ && echo Roblox OK
```

**macOS hoặc Linux.** Trong lúc `npm start` đang chạy, mở thêm một tab Terminal. Nếu lệnh đầu in `FindProxyForURL`, relay đã trả về tệp cấu hình proxy. Nếu lệnh sau in `CONNECT=200` và `HTTP=200`, Roblox đã trả về trang qua relay.

```sh
curl --noproxy '*' -fsS http://127.0.0.1:1081/roblox.pac
curl --noproxy '' --proxy http://127.0.0.1:1081 --max-time 20 \
  -sS -o /dev/null -w 'CONNECT=%{http_connect} HTTP=%{http_code}\n' \
  https://www.roblox.com/
```

| Dấu hiệu | Cách kiểm tra |
| --- | --- |
| Không tìm thấy các tệp cài đặt | Giải nén toàn bộ ZIP, rồi nhấp đúp tệp mở Roblox trong thư mục vừa giải nén. |
| `Relay config missing` | Trên Windows, chạy lại tệp mở Roblox. Trên macOS hoặc Linux, xem lại bước **Lưu khóa relay**. |
| Cloudflare yêu cầu xác nhận email hoặc cấp quyền | Làm theo yêu cầu trong trình duyệt rồi chạy lại tệp mở Roblox. |
| Worker dùng chung trả `404` sau khi đổi khóa | Thoát relay, đổi tên `relay.json` trong thư mục cấu hình Windows, rồi chạy lại Setup với `join` và nhập khóa mới. |
| `Không tải được Wrangler` hoặc lỗi `EBUSY`/`EPERM`/`EFTYPE` khi cài | Relay tải Wrangler vào `%LOCALAPPDATA%\RobloxWebRelay\wrangler-4.173.1` và không chạy tệp `.exe` nào của nó. Nếu vẫn lỗi, xóa thư mục đó, tạm cho phép `%LOCALAPPDATA%\RobloxWebRelay` trong phần mềm diệt virus rồi chạy lại. |
| `EADDRINUSE` | Đóng phiên relay đang dùng cổng `1081` rồi thử lại. |
| Tải được tệp cấu hình proxy nhưng CONNECT trả `502` | Kiểm tra địa chỉ Worker và khóa relay. Nếu cả hai đều đúng, kiểm tra kết nối từ Worker tới Roblox. [Giới hạn TCP của Cloudflare Workers](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/#considerations) |
| CONNECT trả `200` nhưng HTTP khác `200` | Relay đã mở được kết nối. Xem mã HTTP và nội dung phản hồi để biết Roblox trả về gì. |
