#!/usr/bin/env python3
import json,urllib.request as web,urllib.error, pathlib,tomllib,secrets,re,os
config=pathlib.Path.home()/"Library/Preferences/.wrangler/config/default.toml"
auth=tomllib.loads(config.read_text())
token=auth.get("oauth_token")
if not token: raise SystemExit("No Wrangler OAuth session; no request made")
def cf(path, data=None):
 req=web.Request("https://api.cloudflare.com/client/v4"+path, headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"},data=json.dumps(data).encode() if data is not None else None,method="PUT" if data is not None else "GET")
 try:
  with web.urlopen(req,timeout=15) as response: return response.status,json.load(response)
 except urllib.error.HTTPError as err: return err.code,json.load(err)
status, r=cf("/accounts?per_page=50")
accounts=r.get("result") or []
if status!=200 or len(accounts)!=1: raise SystemExit(f"Account selection needed (HTTP {status}, available accounts {len(accounts)})")
acct=accounts[0]["id"]
endpoint=f"/accounts/{acct}/workers/subdomain"
status,r=cf(endpoint)
if status==200 and (r.get("result") or {}).get("subdomain"):
 sub=r["result"]["subdomain"]
 print("Existing workers.dev namespace reused.")
else:
 codes=[x.get("code") for x in r.get("errors",[])]
 if status!=404 and 10007 not in codes and 10011 not in codes and 10027 not in codes and 10034 not in codes:
  raise SystemExit(f"Subdomain not modified: read HTTP {status}, Cloudflare codes {codes}")
 sub="web-relay-"+secrets.token_hex(4)
 s,o=cf(endpoint,{"subdomain":sub})
 if s not in (200,201) or not o.get("success"):
  raise SystemExit(f"Namespace could not be created: HTTP {s}, codes {[x.get('code') for x in o.get('errors',[])]}")
 g,check=cf(endpoint)
 if g!=200 or (check.get("result") or {}).get("subdomain")!=sub:
  raise SystemExit("Namespace creation response received; could not verify by rereading.")
 print("Created and verified a neutral workers.dev namespace.")
name="roblox-web-relay-"+secrets.token_hex(3)
cfg={"name":name,"account_id":acct,"main":"worker.mjs","compatibility_date":"2026-12-01","workers_dev":True,"preview_urls":False,"observability":{"enabled":False}}
app_config=pathlib.Path("deploy.private.json")
with app_config.open("x") as f: json.dump(cfg,f)
private=pathlib.Path("relay.private.json")
with private.open("x") as f: json.dump({"worker":"https://"+name+"."+sub+".workers.dev","key":secrets.token_hex(32)},f)
os.chmod(private,0o600)
print("Prepared unique Worker name and local session key.")
