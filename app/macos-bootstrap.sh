#!/bin/zsh
# Finds Node.js 22.19 or newer, or downloads Node.js LTS from nodejs.org into
# ~/.config/roblox-relay/Node. Used by the macOS app: the last line it prints is
# @@relay {"type":"node","path":"..."}.
set -eu
setopt pipefail

relay_home="$HOME/.config/roblox-relay"
runtime="$relay_home/Node"

usable() {
  [[ -x "$1" && -e "$1:h/npm" ]] || return 1
  "$1" -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 19) ? 0 : 1)' 2>/dev/null
}

report() {
  "$1" -e 'console.log("@@relay " + JSON.stringify({ type: "node", path: process.argv[1] }))' "$1"
  exit 0
}

# Apps do not get the PATH of the Terminal, so look in the usual places too.
for candidate in "$(command -v node 2>/dev/null || true)" /opt/homebrew/bin/node /usr/local/bin/node \
    "$HOME/.volta/bin/node" "$runtime/bin/node"; do
  [[ -n "$candidate" ]] && usable "$candidate" && report "$candidate"
done
for candidate in "$HOME"/.nvm/versions/node/*/bin/node(NOn); do
  usable "$candidate" && report "$candidate"
done

if [[ "$(/usr/sbin/sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" == 1 ]]; then arch=arm64; else arch=x64; fi
release="https://nodejs.org/dist/latest-v24.x"
echo "Đang tải Node.js LTS ($arch) từ nodejs.org..."
mkdir -p -m 700 "$relay_home"
stage=$(mktemp -d "$relay_home/node-download-XXXXXX")
trap 'rm -rf "$stage"' EXIT
/usr/bin/curl -fsSL --max-time 30 -o "$stage/SHASUMS256.txt" "$release/SHASUMS256.txt"
line=$(grep -E "^[0-9a-f]{64}  node-v24\.[0-9]+\.[0-9]+-darwin-$arch\.tar\.gz$" "$stage/SHASUMS256.txt" | head -n 1 || true)
[[ -n "$line" ]] || { echo "Danh sách tải của Node.js không có bản cho macOS $arch."; exit 1; }
hash=${line%% *}
archive=${line##* }
/usr/bin/curl -fsSL --max-time 600 -o "$stage/$archive" "$release/$archive"
echo "$hash  $stage/$archive" | /usr/bin/shasum -a 256 -c - >/dev/null || { echo "Tệp Node.js tải về không khớp mã SHA-256."; exit 1; }
/usr/bin/tar -xzf "$stage/$archive" -C "$stage"
unpacked="$stage/${archive%.tar.gz}"
[[ -x "$unpacked/bin/node" && -e "$unpacked/bin/npm" ]] || { echo "Gói Node.js tải về thiếu node hoặc npm."; exit 1; }
rm -rf "$runtime"
mv "$unpacked" "$runtime"
usable "$runtime/bin/node" || { echo "Node.js vừa tải không chạy được."; exit 1; }
echo "Đã cài Node.js vào $runtime"
report "$runtime/bin/node"
