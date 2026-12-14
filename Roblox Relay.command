#!/bin/zsh
# Roblox Relay for macOS: installs the app into ~/Applications and opens it.
# Double-click this file in Finder, or run: zsh "Roblox Relay.command"
set -eu

source_dir="${0:A:h}/app"
relay_home="$HOME/.config/roblox-relay"
code_dir="$relay_home/app"
bundle_id="local.roblox-web-relay.app"
app_path="$HOME/Applications/Roblox Relay.app"

if [[ ! -f "$source_dir/macos-gui.js" || ! -f "$source_dir/relay-app.mjs" ]]; then
  echo "Không tìm thấy thư mục \"app\" bên cạnh tệp này."
  echo "Hãy giải nén toàn bộ tệp ZIP, rồi mở \"Roblox Relay.command\" trong thư mục vừa giải nén."
  exit 1
fi
if /usr/bin/pgrep -qf "$app_path/Contents/MacOS/"; then
  echo "Roblox Relay đang mở. Thoát app (⌘Q) rồi chạy lại tệp này để cập nhật."
  exit 1
fi

echo "Đang cài Roblox Relay..."
mkdir -p -m 700 "$relay_home"
mkdir -p "$code_dir" "$HOME/Applications"
# The app runs from its own copy, so the downloaded folder can be moved or deleted.
# -X: leave out extended attributes such as the download quarantine flag.
for file in "$source_dir"/*.mjs(N) "$source_dir"/package.json "$source_dir"/package-lock.json \
    "$source_dir"/wrangler.jsonc "$source_dir"/macos-bootstrap.sh; do
  [[ "$file" == *.test.mjs ]] && continue
  /bin/cp -X "$file" "$code_dir/"
done

stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
/usr/bin/osacompile -l JavaScript -s -o "$stage/Roblox Relay.app" "$source_dir/macos-gui.js" 2>&1 |
  { grep -v 'replacing existing signature' || true; }
plist="$stage/Roblox Relay.app/Contents/Info.plist"
/usr/bin/plutil -replace CFBundleIdentifier -string "$bundle_id" "$plist"
/usr/bin/plutil -replace CFBundleName -string "Roblox Relay" "$plist"
/usr/bin/plutil -replace CFBundleDisplayName -string "Roblox Relay" "$plist"
/usr/bin/codesign --force --sign - "$stage/Roblox Relay.app" >/dev/null 2>&1 || true

if [[ -e "$app_path" ]]; then
  existing=$(/usr/bin/plutil -extract CFBundleIdentifier raw -o - "$app_path/Contents/Info.plist" 2>/dev/null || true)
  if [[ "$existing" != "$bundle_id" ]]; then
    echo "Đã có một app khác tên \"Roblox Relay\" trong ~/Applications. Đổi tên hoặc xóa nó rồi chạy lại."
    exit 1
  fi
  rm -rf "$app_path"
fi
mv "$stage/Roblox Relay.app" "$app_path"
/usr/bin/open "$app_path"

echo
echo "Đã cài Roblox Relay vào ~/Applications và mở app."
echo "Lần sau, mở Roblox Relay bằng Spotlight (⌘ Space) hoặc Launchpad. Có thể đóng cửa sổ này."
