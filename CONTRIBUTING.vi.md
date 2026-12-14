# Đóng góp cho Roblox Web Relay

[English](CONTRIBUTING.md) · Tiếng Việt

Cảm ơn bạn đã góp sức. Mọi thay đổi được gửi bằng pull request vào nhánh `main`. Nhánh `main` được bảo vệ: không ai đẩy thẳng lên được, và pull request chỉ merge được khi CI chạy qua.

## Báo lỗi và đề xuất

- Để báo lỗi, mở [issue mới](../../issues/new/choose) và chọn **Báo lỗi**. Đính kèm ảnh chụp cửa sổ app và nhật ký trong **Xem chi tiết**.
- **Đừng bao giờ dán khóa relay** (chuỗi 64 ký tự) hoặc nội dung `relay.json` vào issue. Ai có khóa đều dùng được Worker của bạn.
- Với thay đổi lớn, như tính năng mới, cách chạy *Luôn bật* khác đi hay thiết kế lại giao diện, hãy mở issue trao đổi trước khi viết code.

## Cấu trúc dự án

| Đường dẫn | Vai trò |
| --- | --- |
| `Roblox Relay.cmd` | Mở app Windows (`app/gui.ps1`). |
| `Roblox Relay.command` | Dựng `~/Applications/Roblox Relay.app` từ `app/macos-gui.js` bằng `osacompile`, chép các tệp của app vào `~/.config/roblox-relay/app` rồi mở app. |
| `app/gui.ps1` | Giao diện Windows (WinForms). Chạy `windows-bootstrap.ps1`, rồi `relay-app.mjs --gui`, và hiện tiến độ. |
| `app/macos-gui.js` | Giao diện macOS (Cocoa qua JavaScript for Automation, không cần Xcode). Chạy `macos-bootstrap.sh`, rồi `relay-app.mjs --gui`, giống `gui.ps1`. |
| `app/windows-bootstrap.ps1`, `app/macos-bootstrap.sh` | Tìm hoặc tải Node.js. |
| `app/relay-app.mjs` | Phần chung của app: Wrangler, đăng nhập Cloudflare, triển khai Worker, chế độ chạy, proxy hệ thống, mở trình duyệt. |
| `app/browser-proxy.mjs` | Tìm trình duyệt bỏ qua proxy hệ thống (tiện ích VPN/proxy trong Chromium, proxy riêng trong Firefox/Zen) để app cảnh báo. |
| `app/system-windows.mjs`, `app/system-macos.mjs` | Phần riêng của từng hệ điều hành: cài đặt proxy của hệ thống (*Theo phiên* và *Luôn bật*), relay chạy nền, mở trình duyệt. |
| `app/windows-persistence.ps1` | Windows: đổi cài đặt proxy (`SessionOn`/`SessionOff` cho *Theo phiên*), chạy relay nền và lối tắt Startup cho *Luôn bật*. |
| `app/bridge.mjs` | Relay trên máy: phục vụ tệp PAC và chuyển các yêu cầu CONNECT qua WebSocket tới Worker. |
| `app/worker.mjs` | Cloudflare Worker: mở kết nối TCP tới Roblox. |
| `app/hosts.mjs` | Các tên miền đi qua relay, dùng chung cho Worker, relay và tệp PAC. |

### Giao thức giữa app và Node

Khi chạy với `--gui`, `relay-app.mjs` in các dòng `@@relay {json}` ra stdout:

- `{"type":"step","id":"deps|wrangler|cloudflare|deploy|mode|browser","state":"active|wait|running|done|skip|error","detail":"...","note":"..."}`. `note` không bắt buộc; app nối nó vào thông báo trạng thái.
- `{"type":"info","text":"..."}`, `{"type":"error","text":"..."}`, `{"type":"done","text":"..."}`
- `{"type":"ask","kind":"mode|account|join", ...}`. App trả lời bằng một dòng JSON trên stdin: `{"value": ...}` hoặc `{"cancel": true}`.
- App gửi `{"stop": true}` trên stdin để dừng. Trong phiên *Theo phiên*, relay khôi phục cài đặt proxy rồi thoát. Relay cũng làm vậy khi stdin đóng vì app đã thoát. App chỉ buộc tắt tiến trình nếu sau 6 giây nó vẫn chạy.

Dòng lệnh: `relay-app.mjs open|setup|join|disable [--browser=<default hoặc đường dẫn .exe/.app>] [--browser-name=<tên>] [--keep-language] [--gui]`.

Mọi dòng khác (npm, Wrangler) được đưa vào nhật ký của app.

## Chạy và kiểm tra

Cần Node.js 22.19.0 trở lên.

```sh
cd app
npm ci
npm test
node --check relay-app.mjs
```

Thử các thay đổi cho Windows (app, tệp `.cmd` và `.ps1`) trên máy Windows 10/11 thật hoặc máy ảo. Trên macOS, chạy `zsh "Roblox Relay.command"`. Khi sửa giao diện, bạn có thể bỏ qua bước cài và chạy `ROBLOX_RELAY_APP_DIR="$PWD" osascript -l JavaScript macos-gui.js` trong thư mục `app`.

Trong pull request, ghi rõ bạn đã thử những gì: cài lần đầu, *Theo phiên* (mở Roblox bằng vài trình duyệt, rồi dừng và kiểm tra cài đặt proxy đã được khôi phục), *Luôn bật*, tắt *Luôn bật*, và dùng Worker có sẵn.

## Quy tắc tệp (CI sẽ kiểm tra)

- **Tệp `.ps1` có tiếng Việt phải lưu UTF-8 có BOM.** Windows PowerShell 5.1 đọc tệp không có BOM theo bảng mã ANSI, làm hỏng tiếng Việt. Tệp `.ps1` chỉ có ASCII thì không cần BOM.
- **Tệp `.cmd` chỉ dùng ASCII và xuống dòng CRLF.** Viết thông báo trong đó bằng tiếng Việt không dấu.
- `.gitattributes` đánh dấu `.cmd` và `.ps1` là `-text` để Git không đổi kiểu xuống dòng. Giữ nguyên kiểu xuống dòng khi sửa.
- Tệp `.command` và `.sh` dùng xuống dòng LF và phải giữ quyền chạy (`chmod +x`).
- `macos-gui.js` chạy trong JavaScript for Automation. Dùng `ObjC.import` và cầu nối `$`; không có `require` hay API của Node. CI kiểm tra cú pháp bằng `osacompile`.
- Chuỗi gửi từ PowerShell sang Node qua stdin phải là ASCII. App đã tự đổi các ký tự khác thành `\uXXXX`.
- Tiến trình chạy nền (relay *Luôn bật*) không được thừa hưởng stdout/stderr của tiến trình cha, nếu không app sẽ chờ mãi.

## Gửi pull request

1. Fork repo và tạo nhánh từ `main`, ví dụ `fix/ten-ngan`.
2. Mỗi pull request chỉ làm một việc. Mô tả ngắn gọn bạn đã đổi gì, vì sao, và đã thử thế nào.
3. Chờ CI chạy qua và chủ repo xem xét; có thể bạn sẽ được nhờ sửa thêm.

Khi mở pull request, bạn đồng ý phát hành phần đóng góp theo [giấy phép MIT](LICENSE) của dự án.
