#!/bin/zsh
set -eu
cd -- "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
profile="$HOME/Library/Application Support/Zen-Roblox-Relay"
mkdir -p "$profile"
cat > "$profile/user.js" <<'PREF'
user_pref("network.proxy.type", 2);
user_pref("network.proxy.failover_direct", false);
user_pref("network.proxy.autoconfig_url", "http://127.0.0.1:1081/roblox.pac");
PREF
node --input-type=module - <<'JS'
import { readRelayConfig } from './relay-config.mjs';
const {worker,key}=readRelayConfig();
try {
 const r=await fetch(worker+'/health',{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(7000)});
 if(!r.ok) throw Error('HTTP '+r.status);
} catch (e) {
 console.error('Cloudflare Relay chưa kết nối được:',e.cause?.code??e.message);
 process.exit(1);
}
JS
node bridge.mjs &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..20}; do
 if /usr/bin/curl -fsS --noproxy '*' --max-time 1 http://127.0.0.1:1081/roblox.pac >/dev/null; then break; fi
 kill -0 "$pid" 2>/dev/null || exit 1
 sleep .15
done
kill -0 "$pid" 2>/dev/null || exit 1
/Applications/Zen.app/Contents/MacOS/zen -no-remote -profile "$profile" "https://www.roblox.com/"
