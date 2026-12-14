# Roblox Web Relay

Mở trang Roblox quốc tế bằng trình duyệt mà không cần cài hay bật VPN. Roblox Web Relay chuyển tiếp kết nối qua Cloudflare Workers.

Các phép đo trên mạng Viettel và FPT Telecom ghi nhận `www.roblox.com` bị chặn. Tại Việt Nam, Roblox cũng có bản phát hành chính thức của VNG. [Kết quả đo theo nhà mạng](https://vpnalert.com/tools/censorship-monitor/vietnam/roblox/), [Hỗ trợ Roblox - VNG](https://en.help.roblox.com/hc/vi/articles/27349697955220-C%C3%A2u-h%E1%BB%8Fi-th%C6%B0%E1%BB%9Dng-g%E1%BA%B7p-Roblox-Ph%C3%A1t-h%C3%A0nh-ch%C3%ADnh-th%E1%BB%A9c-VNG)

## Tốc độ khi mở web và khi chơi

- **Tải trang Roblox.** Kết nối HTTPS tới `roblox.com` và `rbxcdn.com` đi từ trình duyệt qua relay trên máy bạn, rồi tới Cloudflare Worker. Các trang khác, kể cả `create.roblox.com`, vẫn kết nối trực tiếp. Trang Roblox tải nhanh hay chậm tùy vào cả hai chặng từ máy bạn tới Cloudflare và từ Cloudflare tới Roblox.
- **Vào game.** Relay chỉ chuyển tiếp kết nối web qua TCP. Roblox Player dùng đường mạng riêng để gửi dữ liệu trong game qua UDP. Ping và độ ổn định trong game vẫn phụ thuộc vào nhà mạng, chất lượng kết nối của bạn và máy chủ Roblox. [Hướng dẫn kết nối của Roblox](https://en.help.roblox.com/hc/en-us/articles/203312880-General-Connection-Problems)

Nếu trang Roblox đã tải mà bấm **Play** vẫn báo lỗi, hãy kiểm tra kết nối của Roblox Player. Các lệnh ở cuối trang chỉ kiểm tra đường tới trang web qua relay.

## Windows (Chrome hoặc Edge)

1. Tạo tài khoản Cloudflare và xác nhận email nếu Cloudflare yêu cầu. [Đăng ký Cloudflare](https://dash.cloudflare.com/sign-up)
2. Tải ZIP của dự án, chuột phải vào tệp ZIP và chọn **Giải nén tất cả** (Extract All). Đừng mở tệp ngay bên trong ZIP: nếu cửa sổ còn cột *Compressed size* hoặc nút *Giải nén tất cả* thì bạn vẫn đang ở trong ZIP.
3. Trong thư mục vừa giải nén, nhấp đúp `Roblox Relay.cmd`. Cửa sổ **Roblox Relay** sẽ mở ra. Nếu Windows SmartScreen hỏi, chọn **More info → Run anyway**.
4. Chọn trình duyệt rồi bấm **Cài đặt và mở Roblox**. App hiện từng bước kèm giải thích: chuẩn bị Node.js, cài gói, tải công cụ Cloudflare, đăng nhập Cloudflare, triển khai Worker, chọn chế độ chạy, mở Roblox.
5. Khi trình duyệt mở trang Cloudflare, đăng nhập rồi bấm **Allow**. Nếu máy đã đăng nhập Cloudflare từ trước, app dùng lại phiên đó và bỏ qua bước này. Nếu bạn có nhiều tài khoản Cloudflare, app sẽ hỏi dùng tài khoản nào.
6. Lần đầu, Worker mới có thể mất 1–3 phút mới hoạt động. App tự chờ và hiện số giây đã chờ.
7. Chọn **Theo phiên** hoặc **Luôn bật** (xem bên dưới). Roblox sẽ mở trong hồ sơ trình duyệt bạn dùng gần nhất.

Lần sau chỉ cần mở `Roblox Relay.cmd` và bấm **Mở Roblox**.

Roblox chọn ngôn ngữ trang theo ngôn ngữ của trình duyệt, nên trình duyệt tiếng Việt sẽ bị chuyển sang `roblox.com/vi`. Ô **Roblox tiếng Anh (bản quốc tế)** (bật sẵn) đặt tiếng Anh lên đầu danh sách ngôn ngữ của hồ sơ trình duyệt khi app mở Roblox; tiếng Việt vẫn ở sau. Các trang khác cũng sẽ ưu tiên tiếng Anh. Muốn giữ nguyên, bỏ chọn ô này trước khi bấm **Mở Roblox**, và đổi lại thứ tự trong `chrome://settings/languages` hoặc `edge://settings/languages` nếu cần. Nếu đã đăng nhập, ngôn ngữ trong **Cài đặt tài khoản Roblox** cũng ảnh hưởng tới trang hiển thị. Bấm **Xem chi tiết** để xem nhật ký nếu có lỗi.

Các nút khác trong app:

- **Đổi chế độ chạy**: chuyển giữa Theo phiên và Luôn bật, vẫn dùng Worker đã cài.
- **Dùng Worker có sẵn...**: nhập địa chỉ Worker và khóa relay mà người khác đã cài, thay vì tạo Worker mới. Nếu máy đã có cấu hình, tệp cũ được đổi tên thành `relay.json.bak-...`.
- **Tắt Luôn bật**: gỡ cài đặt proxy của Windows và tắt relay chạy nền.

### Theo phiên và Luôn bật

**Theo phiên** (khuyên dùng): relay chỉ chạy khi bạn bấm **Mở Roblox** trong app. App sẽ nhắc bạn thoát hẳn trình duyệt trước, rồi mở lại trình duyệt kèm cấu hình proxy. Giữ app mở trong khi chơi; đóng trình duyệt là relay dừng. Nếu đã đóng hết cửa sổ Edge mà app vẫn đợi, vào `edge://settings/system` để tắt **Startup boost**. [Hướng dẫn của Microsoft](https://support.microsoft.com/en-us/edge/get-help-with-startup-boost)

**Luôn bật**: relay tự chạy khi bạn đăng nhập Windows và mọi trình duyệt dùng cài đặt proxy của Windows đều đi qua relay cho `roblox.com` và `rbxcdn.com`; các trang khác vẫn kết nối trực tiếp. App ghi địa chỉ `http://127.0.0.1:1081/roblox.pac` vào mục **Use setup script** trong **Settings → Network & internet → Proxy**, nên không cần quyền quản trị và trình duyệt không báo "được tổ chức quản lý". Roblox Player cũng có thể đi qua relay vì nó dùng cài đặt proxy của Windows. Nếu Windows đã có proxy khác, hoặc trình duyệt có chính sách proxy do quản trị viên đặt, app sẽ dừng và đề nghị dùng Theo phiên.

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

Relay hỗ trợ Windows 64-bit với Chrome hoặc Edge. Lần đầu chạy, app tải Node.js về `%LOCALAPPDATA%\RobloxWebRelay\Node` nếu máy chưa có bản phù hợp, rồi tải các gói cần dùng. Wrangler, công cụ triển khai của Cloudflare, được cài riêng vào `%LOCALAPPDATA%\RobloxWebRelay\wrangler-4.173.1`. Nếu tài khoản Cloudflare chưa có tên miền phụ `workers.dev`, app sẽ đăng ký tên miền phụ trước khi tạo khóa và triển khai Worker. Tệp `%LOCALAPPDATA%\RobloxWebRelay\relay.json` lưu địa chỉ Worker và khóa relay bên ngoài thư mục dự án. [Bản Node.js hỗ trợ dài hạn](https://nodejs.org/dist/latest-v24.x/), [Tên miền phụ workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)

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

**Windows.** Giữ relay chạy (app đang mở Roblox ở chế độ Theo phiên, hoặc đã bật Luôn bật) và mở một cửa sổ Command Prompt. Lệnh đầu kiểm tra tệp cấu hình proxy. Lệnh sau in `Roblox OK` nếu máy chủ Roblox trả về mã HTTP dưới 400 qua proxy.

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
| `Khong tim thay thu muc "app"` | Bạn đang mở tệp bên trong ZIP. Chọn **Giải nén tất cả**, rồi nhấp đúp `Roblox Relay.cmd` trong thư mục vừa giải nén. |
| `Relay config missing` | Trên Windows, mở lại app và bấm **Cài đặt và mở Roblox**. Trên macOS hoặc Linux, xem lại bước **Lưu khóa relay**. |
| Cloudflare yêu cầu xác nhận email hoặc cấp quyền | Làm theo yêu cầu trong trình duyệt rồi chạy lại tệp mở Roblox. |
| Worker dùng chung trả `404` sau khi đổi khóa | Trong app, bấm **Dùng Worker có sẵn...** và nhập khóa mới. |
| Worker mới trả `404` hoặc app báo Worker chưa trả lời sau 3 phút | Worker đã triển khai nhưng chưa tới mọi máy chủ Cloudflare. Chờ vài phút rồi bấm lại **Cài đặt và mở Roblox**; app dùng lại Worker cũ, không tạo Worker mới. |
| Bật **Luôn bật** báo Windows đã có proxy khác | Tắt proxy đó trong **Settings → Network & internet → Proxy**, hoặc dùng **Theo phiên**. |
| `Không tải được Wrangler` hoặc lỗi `EBUSY`/`EPERM`/`EFTYPE` khi cài | Relay tải Wrangler vào `%LOCALAPPDATA%\RobloxWebRelay\wrangler-4.173.1` và không chạy tệp `.exe` nào của nó. Nếu vẫn lỗi, xóa thư mục đó, tạm cho phép `%LOCALAPPDATA%\RobloxWebRelay` trong phần mềm diệt virus rồi chạy lại. |
| `EADDRINUSE` | Đóng phiên relay đang dùng cổng `1081` rồi thử lại. |
| Tải được tệp cấu hình proxy nhưng CONNECT trả `502` | Kiểm tra địa chỉ Worker và khóa relay. Nếu cả hai đều đúng, kiểm tra kết nối từ Worker tới Roblox. [Giới hạn TCP của Cloudflare Workers](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/#considerations) |
| CONNECT trả `200` nhưng HTTP khác `200` | Relay đã mở được kết nối. Xem mã HTTP và nội dung phản hồi để biết Roblox trả về gì. |

## Đóng góp và giấy phép

Mọi người đều có thể báo lỗi qua Issues và gửi pull request. Xem [CONTRIBUTING.md](CONTRIBUTING.md) để biết cách chạy, kiểm tra và gửi thay đổi. Dự án phát hành theo [giấy phép MIT](LICENSE).
