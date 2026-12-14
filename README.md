# Roblox Web Relay

Mở trang Roblox quốc tế bằng trình duyệt mà không cần cài hay bật VPN. Roblox Web Relay chuyển tiếp kết nối qua Cloudflare Workers.

Các phép đo trên mạng Viettel và FPT Telecom ghi nhận `www.roblox.com` bị chặn. Tại Việt Nam, Roblox cũng có bản phát hành chính thức của VNG. [Kết quả đo theo nhà mạng](https://vpnalert.com/tools/censorship-monitor/vietnam/roblox/), [Hỗ trợ Roblox - VNG](https://en.help.roblox.com/hc/vi/articles/27349697955220-C%C3%A2u-h%E1%BB%8Fi-th%C6%B0%E1%BB%9Dng-g%E1%BA%B7p-Roblox-Ph%C3%A1t-h%C3%A0nh-ch%C3%ADnh-th%E1%BB%A9c-VNG)

## Tốc độ khi mở web và khi chơi

- **Tải trang Roblox.** Kết nối HTTPS tới `roblox.com` và `rbxcdn.com` đi từ trình duyệt qua relay trên máy bạn, rồi tới Cloudflare Worker. Các trang khác, kể cả `create.roblox.com`, vẫn kết nối trực tiếp. Trang Roblox tải nhanh hay chậm tùy vào cả hai chặng từ máy bạn tới Cloudflare và từ Cloudflare tới Roblox.
- **Vào game.** Relay chỉ chuyển tiếp kết nối web qua TCP. Roblox Player dùng đường mạng riêng để gửi dữ liệu trong game qua UDP. Ping và độ ổn định trong game vẫn phụ thuộc vào nhà mạng, chất lượng kết nối của bạn và máy chủ Roblox. [Hướng dẫn kết nối của Roblox](https://en.help.roblox.com/hc/en-us/articles/203312880-General-Connection-Problems)

Nếu trang Roblox đã tải mà bấm **Play** vẫn báo lỗi, hãy kiểm tra kết nối của Roblox Player. Các lệnh ở cuối trang chỉ kiểm tra đường tới trang web qua relay.

## Dùng với trình duyệt nào?

Trình duyệt nào dùng cài đặt proxy của hệ thống cũng được. Đây là cài đặt mặc định của Chrome, Edge, Cốc Cốc, Brave, Opera, Vivaldi, Arc, Safari, Firefox, Zen... App ghi địa chỉ `http://127.0.0.1:1081/roblox.pac` vào cài đặt proxy của Windows hoặc macOS. Tệp này chỉ đưa `roblox.com` và `rbxcdn.com` qua relay; các trang khác, kể cả `create.roblox.com`, vẫn kết nối trực tiếp.

Ô **Trình duyệt** trong app chỉ chọn trình duyệt sẽ mở Roblox khi bạn bấm **Mở Roblox**. Trong lúc relay chạy, các trình duyệt khác dùng cài đặt proxy của hệ thống cũng vào được Roblox, và không cần thoát trình duyệt trước.

Trình duyệt **không** đi qua relay khi:

- Một tiện ích VPN hoặc proxy (ví dụ Urban VPN Proxy) đang điều khiển proxy của trình duyệt. Nhiều tiện ích VPN vẫn giữ quyền này cả khi đã tắt VPN; hãy tắt hẳn tiện ích trong `chrome://extensions` (hoặc trang tiện ích của trình duyệt).
- Bạn đã đặt proxy riêng trong trình duyệt. Trong Firefox hoặc Zen, chọn **Use system proxy settings** trong **Settings → Network Settings**.

Khi mở Roblox, app kiểm tra Chrome, Edge, Cốc Cốc, Brave, Vivaldi, Arc, Firefox và Zen và ghi rõ trình duyệt nào sẽ không đi qua relay, kèm lý do. Sau khi sửa, tải lại trang Roblox.

## Windows

1. Tạo tài khoản Cloudflare và xác nhận email nếu Cloudflare yêu cầu. [Đăng ký Cloudflare](https://dash.cloudflare.com/sign-up)
2. Tải ZIP của dự án, chuột phải vào tệp ZIP và chọn **Giải nén tất cả** (Extract All). Đừng mở tệp ngay bên trong ZIP: nếu cửa sổ còn cột *Compressed size* hoặc nút *Giải nén tất cả* thì bạn vẫn đang ở trong ZIP.
3. Trong thư mục vừa giải nén, nhấp đúp `Roblox Relay.cmd`. Cửa sổ **Roblox Relay** sẽ mở ra. Nếu Windows SmartScreen hỏi, chọn **More info → Run anyway**.
4. Chọn trình duyệt rồi bấm **Cài đặt và mở Roblox**. Danh sách gồm các trình duyệt đã cài trên Windows; trình duyệt mặc định được chọn sẵn. App hiện từng bước kèm giải thích: chuẩn bị Node.js, cài gói, tải công cụ Cloudflare, đăng nhập Cloudflare, triển khai Worker, chọn chế độ chạy, mở Roblox.
5. Khi trình duyệt mở trang Cloudflare, đăng nhập rồi bấm **Allow**. Nếu máy đã đăng nhập Cloudflare từ trước, app dùng lại phiên đó và bỏ qua bước này. Nếu bạn có nhiều tài khoản Cloudflare, app sẽ hỏi dùng tài khoản nào.
6. Lần đầu, Worker mới có thể mất 1–3 phút mới hoạt động. App tự chờ và hiện số giây đã chờ.
7. Chọn **Theo phiên** hoặc **Luôn bật** (xem bên dưới).

Lần sau chỉ cần mở `Roblox Relay.cmd` và bấm **Mở Roblox**.

Lần đầu chạy, app tải Node.js về `%LOCALAPPDATA%\RobloxWebRelay\Node` nếu máy chưa có bản phù hợp, rồi tải các gói cần dùng. Wrangler, công cụ triển khai của Cloudflare, được cài riêng vào `%LOCALAPPDATA%\RobloxWebRelay\wrangler-4.173.1`. Nếu tài khoản Cloudflare chưa có tên miền phụ `workers.dev`, app sẽ đăng ký tên miền phụ trước khi tạo khóa và triển khai Worker. Tệp `%LOCALAPPDATA%\RobloxWebRelay\relay.json` lưu địa chỉ Worker và khóa relay bên ngoài thư mục dự án. Relay hỗ trợ Windows 64-bit. [Bản Node.js hỗ trợ dài hạn](https://nodejs.org/dist/latest-v24.x/), [Tên miền phụ workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/)

## macOS

Cần macOS 12 trở lên.

1. Tạo tài khoản Cloudflare và xác nhận email nếu Cloudflare yêu cầu. [Đăng ký Cloudflare](https://dash.cloudflare.com/sign-up)
2. Tải ZIP của dự án và nhấp đúp tệp ZIP để giải nén.
3. Trong thư mục vừa giải nén, nhấp đúp `Roblox Relay.command`. Nếu macOS báo không mở được vì không kiểm tra được nhà phát triển, mở **Cài đặt hệ thống → Quyền riêng tư & Bảo mật**, kéo xuống và bấm **Vẫn mở** (Open Anyway), rồi nhấp đúp lại. Cách khác: mở Terminal, gõ `zsh` và một dấu cách, kéo tệp `Roblox Relay.command` vào cửa sổ Terminal rồi nhấn Return. [Hướng dẫn của Apple](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac)
4. Tệp này cài app **Roblox Relay** vào `~/Applications` rồi mở app. Các tệp của app được chép vào `~/.config/roblox-relay/app`, nên sau đó bạn có thể xóa thư mục vừa tải về.
5. Chọn trình duyệt rồi bấm **Cài đặt và mở Roblox**. Danh sách gồm các trình duyệt đã cài trên máy; trình duyệt mặc định được chọn sẵn. Các bước giống như trên Windows (bước 4–7 ở trên).

Lần sau, mở **Roblox Relay** bằng Spotlight (⌘ Space) hoặc Launchpad và bấm **Mở Roblox**. Để cập nhật, thoát Roblox Relay (⌘Q), tải bản mới rồi mở `Roblox Relay.command` trong bản mới.

Nếu máy chưa có Node.js 22.19.0 trở lên, app tải Node.js LTS về `~/.config/roblox-relay/Node`. Wrangler được cài vào `~/.config/roblox-relay/wrangler-4.173.1`, còn địa chỉ Worker và khóa relay được lưu trong `~/.config/roblox-relay/relay.json`. Nếu bạn đã tạo tệp này bằng các lệnh ở mục [Chạy thủ công](#chạy-thủ-công-trên-linux-hoặc-macos), app dùng lại nó.

## Các nút trong app

- **Mở Roblox**: chạy relay và mở Roblox trong trình duyệt đã chọn.
- **Dừng**: dừng relay của phiên đang chạy và khôi phục cài đặt proxy.
- **Đổi chế độ chạy**: chuyển giữa Theo phiên và Luôn bật, vẫn dùng Worker đã cài.
- **Dùng Worker có sẵn...**: nhập địa chỉ Worker và khóa relay mà người khác đã cài, thay vì tạo Worker mới. Nếu máy đã có cấu hình, tệp cũ được đổi tên thành `relay.json.bak-...`.
- **Tắt Luôn bật**: gỡ cài đặt proxy của hệ thống và tắt relay chạy nền.

Bấm **Xem chi tiết** để xem nhật ký nếu có lỗi.

### Theo phiên và Luôn bật

**Theo phiên** (khuyên dùng): relay chỉ chạy khi bạn bấm **Mở Roblox** trong app. App bật cài đặt proxy của hệ thống trong lúc relay chạy; giữ app mở trong khi chơi. Khi bạn bấm **Dừng** hoặc đóng app, relay dừng và cài đặt proxy được trả lại như cũ. Nếu app bị tắt đột ngột (mất điện, buộc thoát), lần sau bấm **Mở Roblox**, app khôi phục cài đặt cũ trước khi chạy.

**Luôn bật**: relay tự chạy khi bạn đăng nhập (Windows: lối tắt trong thư mục Startup; macOS: LaunchAgent `local.roblox-web-relay.background`) và cài đặt proxy luôn trỏ tới relay. Bạn mở Roblox trong trình duyệt như bình thường mà không cần mở app. Roblox Player cũng có thể đi qua relay nếu nó dùng cài đặt proxy của hệ thống.

Cài đặt proxy mà app thay đổi:

- **Windows**: mục **Use setup script** trong **Settings → Network & internet → Proxy**. Không cần quyền quản trị và trình duyệt không báo "được tổ chức quản lý".
- **macOS**: **Cấu hình proxy tự động** của từng kết nối mạng trong **Cài đặt hệ thống → Mạng → (kết nối) → Chi tiết → Proxy**. App đổi cài đặt bằng lệnh `networksetup`; với tài khoản quản trị, macOS không hỏi mật khẩu. Sau khi tắt, ô địa chỉ có thể vẫn ghi `http://127.0.0.1:1081/roblox.pac` nhưng mục này đã tắt.

Nếu hệ thống đã dùng một proxy khác, hoặc trên Windows trình duyệt có chính sách proxy do quản trị viên đặt, app dừng và báo cho bạn thay vì ghi đè.

### Roblox tiếng Anh

Roblox chọn ngôn ngữ trang theo ngôn ngữ của trình duyệt, nên trình duyệt tiếng Việt sẽ bị chuyển sang `roblox.com/vi`. Ô **Roblox tiếng Anh (bản quốc tế)** (bật sẵn) áp dụng cho trình duyệt nhân Chromium (Chrome, Edge, Cốc Cốc, Brave, Vivaldi, Arc): khi app mở trình duyệt, tiếng Anh được đặt lên đầu danh sách ngôn ngữ của hồ sơ trình duyệt; tiếng Việt vẫn ở sau. Các trang khác cũng sẽ ưu tiên tiếng Anh. Trình duyệt chỉ nhận cài đặt này khi nó **chưa mở**; nếu trình duyệt đang mở, app nhắc bạn thoát hẳn trình duyệt rồi bấm **Mở Roblox** lần nữa.

Với Firefox, Zen và Safari, app không đổi được ngôn ngữ. Hãy đưa English lên đầu danh sách ngôn ngữ hiển thị trang trong cài đặt của trình duyệt (Safari dùng thứ tự ngôn ngữ của macOS). Muốn giữ nguyên ngôn ngữ, bỏ chọn ô này trước khi bấm **Mở Roblox**, và đổi lại thứ tự trong `chrome://settings/languages` hoặc `edge://settings/languages` nếu cần. Nếu đã đăng nhập, ngôn ngữ trong **Cài đặt tài khoản Roblox** cũng ảnh hưởng tới trang hiển thị.

## Chạy thủ công trên Linux hoặc macOS

Trên Linux chưa có app; bạn chạy relay bằng Terminal. Cách này cũng dùng được trên macOS nếu không muốn dùng app.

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

Sau đó làm tiếp bước 4.

### 4. Chạy relay và trỏ trình duyệt tới relay

Trong thư mục `app`, chạy `npm start` và giữ Terminal mở. Rồi cho trình duyệt dùng tệp cấu hình proxy `http://127.0.0.1:1081/roblox.pac`, theo một trong hai cách:

- **Cho các trình duyệt dùng proxy của hệ thống:** đặt địa chỉ trên làm cấu hình proxy tự động của hệ thống (GNOME: **Settings → Network → Network Proxy → Automatic**). Firefox và Zen dùng cài đặt này khi để **Use system proxy settings**.
- **Cho một trình duyệt Firefox hoặc Zen:** mở **Settings** (Zen: `about:preferences`), tìm **Network Settings**, chọn **Automatic proxy configuration URL**, dán địa chỉ trên rồi lưu. [Hướng dẫn của Firefox](https://support.mozilla.org/en-US/kb/connection-settings-firefox)

Mở [Roblox](https://www.roblox.com/). Khi dùng xong, khôi phục cài đặt proxy rồi nhấn **Ctrl+C** trong Terminal.

Trên macOS, nếu Zen được cài trong `/Applications`, bạn cũng có thể chạy `./"Open Roblox in Zen.command"` trong thư mục `app` để mở Roblox bằng một hồ sơ Zen riêng mà không đổi cài đặt proxy của hệ thống.

## Kiểm tra và xử lý lỗi

**Windows.** Giữ relay chạy (app đang chạy phiên Theo phiên, hoặc đã bật Luôn bật) và mở một cửa sổ Command Prompt. Lệnh đầu kiểm tra tệp cấu hình proxy. Lệnh sau in `Roblox OK` nếu máy chủ Roblox trả về mã HTTP dưới 400 qua proxy.

```bat
curl.exe --noproxy "*" -fsS http://127.0.0.1:1081/roblox.pac
curl.exe --noproxy "" --proxy http://127.0.0.1:1081 --max-time 20 -fsS -o NUL https://www.roblox.com/ && echo Roblox OK
```

**macOS hoặc Linux.** Trong lúc relay chạy (app đang chạy phiên Theo phiên, đã bật Luôn bật, hoặc `npm start` đang chạy), mở một cửa sổ Terminal. Nếu lệnh đầu in `FindProxyForURL`, relay đã trả về tệp cấu hình proxy. Nếu lệnh sau in `CONNECT=200` và `HTTP=200`, Roblox đã trả về trang qua relay.

```sh
curl --noproxy '*' -fsS http://127.0.0.1:1081/roblox.pac
curl --noproxy '' --proxy http://127.0.0.1:1081 --max-time 20 \
  -sS -o /dev/null -w 'CONNECT=%{http_connect} HTTP=%{http_code}\n' \
  https://www.roblox.com/
```

| Dấu hiệu | Cách kiểm tra |
| --- | --- |
| `Khong tim thay thu muc "app"` | Bạn đang mở tệp bên trong ZIP. Chọn **Giải nén tất cả**, rồi nhấp đúp `Roblox Relay.cmd` trong thư mục vừa giải nén. |
| macOS không cho mở `Roblox Relay.command` | Mở **Cài đặt hệ thống → Quyền riêng tư & Bảo mật** và bấm **Vẫn mở**, hoặc chạy `zsh "Roblox Relay.command"` trong Terminal (xem mục [macOS](#macos)). |
| App macOS báo không tìm thấy các tệp của app | Mở lại `Roblox Relay.command` trong thư mục đã tải về để cài lại. |
| `Relay config missing` | Mở lại app và bấm **Cài đặt và mở Roblox**. Khi chạy thủ công, xem lại bước **Lưu khóa relay**. |
| Cloudflare yêu cầu xác nhận email hoặc cấp quyền | Làm theo yêu cầu trong trình duyệt rồi chạy lại tệp mở Roblox. |
| Worker dùng chung trả `404` sau khi đổi khóa | Trong app, bấm **Dùng Worker có sẵn...** và nhập khóa mới. |
| Worker mới trả `404` hoặc app báo Worker chưa trả lời sau 3 phút | Worker đã triển khai nhưng chưa tới mọi máy chủ Cloudflare. Chờ vài phút rồi bấm lại **Cài đặt và mở Roblox**; app dùng lại Worker cũ, không tạo Worker mới. |
| App báo hệ thống đã dùng proxy khác | Tắt proxy đó trong **Settings → Network & internet → Proxy** (Windows) hoặc **Cài đặt hệ thống → Mạng → (kết nối) → Chi tiết → Proxy** (macOS), rồi thử lại. |
| Relay đang chạy nhưng một trình duyệt vẫn không vào được Roblox | Xem thông báo màu cam trong app: trình duyệt đó có tiện ích VPN/proxy đang điều khiển proxy, hoặc có cài đặt proxy riêng (xem [Dùng với trình duyệt nào?](#dùng-với-trình-duyệt-nào)). Sửa xong thì tải lại trang. |
| `Không tải được Wrangler` hoặc lỗi `EBUSY`/`EPERM`/`EFTYPE` khi cài | Relay tải Wrangler vào `%LOCALAPPDATA%\RobloxWebRelay\wrangler-4.173.1` và không chạy tệp `.exe` nào của nó. Nếu vẫn lỗi, xóa thư mục đó, tạm cho phép `%LOCALAPPDATA%\RobloxWebRelay` trong phần mềm diệt virus rồi chạy lại. |
| `EADDRINUSE` hoặc `cổng 1081 đang bận` | Đóng phiên relay khác đang dùng cổng `1081` (một cửa sổ app khác, `npm start`, `Open Roblox in Zen.command`) rồi thử lại. |
| Tải được tệp cấu hình proxy nhưng CONNECT trả `502` | Kiểm tra địa chỉ Worker và khóa relay. Nếu cả hai đều đúng, kiểm tra kết nối từ Worker tới Roblox. [Giới hạn TCP của Cloudflare Workers](https://developers.cloudflare.com/workers/runtime-apis/tcp-sockets/#considerations) |
| CONNECT trả `200` nhưng HTTP khác `200` | Relay đã mở được kết nối. Xem mã HTTP và nội dung phản hồi để biết Roblox trả về gì. |

## Đóng góp và giấy phép

Mọi người đều có thể báo lỗi qua Issues và gửi pull request. Xem [CONTRIBUTING.md](CONTRIBUTING.md) để biết cách chạy, kiểm tra và gửi thay đổi. Dự án phát hành theo [giấy phép MIT](LICENSE).
