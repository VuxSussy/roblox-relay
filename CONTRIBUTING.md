# Đóng góp cho Roblox Web Relay

Cảm ơn bạn muốn góp sức! Mọi thay đổi được nhận qua **pull request** vào nhánh `main`. Nhánh `main` được bảo vệ: không đẩy thẳng lên được, và pull request chỉ merge được khi CI chạy qua.

## Báo lỗi hoặc đề xuất

- Báo lỗi: mở [Issue mới](../../issues/new/choose) và chọn **Báo lỗi**. Đính kèm ảnh chụp cửa sổ app và nội dung trong **Xem chi tiết**.
- **Đừng dán khóa relay** (chuỗi 64 ký tự) hoặc nội dung tệp `relay.json` vào issue. Ai có khóa đều dùng được Worker của bạn.
- Thay đổi lớn (tính năng mới, đổi cách chạy Luôn bật, đổi giao diện): mở issue trao đổi trước khi viết code.

## Cấu trúc dự án

| Đường dẫn | Vai trò |
| --- | --- |
| `Roblox Relay.cmd` | Mở app Windows (`app/gui.ps1`). |
| `app/gui.ps1` | Giao diện WinForms. Chạy `windows-bootstrap.ps1` rồi `windows-relay.mjs --gui` và hiển thị tiến độ. |
| `app/windows-bootstrap.ps1` | Tìm hoặc tải Node.js. |
| `app/windows-relay.mjs` | Cài đặt: Wrangler, đăng nhập Cloudflare, triển khai Worker, chọn chế độ, mở trình duyệt. |
| `app/windows-persistence.ps1` | Chế độ Luôn bật: relay chạy nền, lối tắt Startup, cài đặt proxy của Windows. |
| `app/bridge.mjs` | Relay chạy trên máy: phục vụ tệp PAC và chuyển kết nối CONNECT qua WebSocket tới Worker. |
| `app/worker.mjs` | Cloudflare Worker: mở kết nối TCP tới Roblox. |
| `app/hosts.mjs` | Danh sách tên miền đi qua relay, dùng chung cho Worker, relay và tệp PAC. |
| `Open Roblox.cmd`, `Setup Roblox Relay.cmd`, ... | Cách dùng cũ bằng dòng lệnh, vẫn được hỗ trợ. |

### Giao thức giữa app và Node

Khi chạy với `--gui`, `windows-relay.mjs` in các dòng `@@relay {json}` ra stdout:

- `{"type":"step","id":"deps|wrangler|cloudflare|deploy|mode|browser","state":"active|wait|running|done|skip|error","detail":"..."}`
- `{"type":"info","text":"..."}`, `{"type":"error","text":"..."}`, `{"type":"done","text":"..."}`
- `{"type":"ask","kind":"mode|account|join", ...}`: app trả lời bằng một dòng JSON trên stdin, `{"value": ...}` hoặc `{"cancel": true}`.

Các dòng khác (npm, Wrangler) được đưa vào nhật ký của app.

## Chạy và kiểm tra

Cần Node.js 22.19.0 trở lên.

```sh
cd app
npm ci
npm test
node --check windows-relay.mjs
```

Phần Windows (app, `.cmd`, `.ps1`) phải thử trên Windows 10/11 thật hoặc máy ảo. Hãy ghi trong pull request bạn đã thử những gì: cài lần đầu, Theo phiên, Luôn bật, Tắt Luôn bật, Dùng Worker có sẵn.

## Quy tắc tệp (CI sẽ kiểm tra)

- **`.ps1` có tiếng Việt phải lưu UTF-8 có BOM.** Windows PowerShell 5.1 đọc tệp không có BOM theo bảng mã ANSI, tiếng Việt sẽ bị lỗi font. Tệp `.ps1` chỉ có ASCII thì không cần BOM.
- **`.cmd` chỉ dùng ký tự ASCII và xuống dòng CRLF.** Thông báo trong `.cmd` viết tiếng Việt không dấu.
- `.gitattributes` đặt `.cmd` và `.ps1` là `-text` để Git không đổi kiểu xuống dòng; hãy giữ nguyên kiểu xuống dòng khi sửa.
- Chuỗi gửi qua stdin từ PowerShell sang Node chỉ dùng ASCII (app đã tự đổi ký tự khác thành `\uXXXX`).
- Tiến trình chạy nền (relay Luôn bật) không được thừa hưởng stdout/stderr của tiến trình cha, nếu không app sẽ chờ mãi.

## Gửi pull request

1. Fork repo, tạo nhánh mới từ `main` (ví dụ `fix/ten-loi`).
2. Mỗi pull request làm một việc. Viết mô tả ngắn: sửa gì, vì sao, đã thử thế nào.
3. Chờ CI qua và chủ repo xem xét. Có thể bạn sẽ được nhờ sửa thêm.

Khi gửi pull request, bạn đồng ý phát hành phần đóng góp theo [giấy phép MIT](LICENSE) của dự án.
