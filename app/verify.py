import subprocess as sp,time,concurrent.futures,re,json,urllib.request
from pathlib import Path
p=sp.Popen(['node','bridge.mjs'],stdout=sp.PIPE,stderr=sp.STDOUT,text=True)
try:
 line=p.stdout.readline().strip()
 if line!='Roblox web relay ready': raise SystemExit(line or 'Bridge did not start')
 def curl(t):
  label,url,prox=t
  opts=['--noproxy','','--proxy','http://127.0.0.1:1081'] if prox else ['--noproxy','*']
  s=sp.run(['/usr/bin/curl','-sS','--max-time','18','--connect-timeout','13','-w','\nHTTP=%{http_code} SIZE=%{size_download} CONNECT=%{http_connect}',*opts,url],capture_output=True)
  data=s.stdout.decode(errors='replace'); body,summ=data.rsplit('\n',1) if '\n' in data else ('',data)
  title=re.search(r'<title[^>]*>(.*?)</title>',body,re.S|re.I)
  print(label,summ,(title.group(1).strip()[:130] if title else ''),s.stderr.decode(errors='replace').strip(),flush=True)
 tests=[
 ('home','https://www.roblox.com/',True),
 ('game','https://www.roblox.com/games/4783966408/Plates-of-Fate-Remastered',True),
 ('login','https://www.roblox.com/login',True),
 ('non-Roblox rejected','https://example.com/',True),
 ('Steam direct','https://store.steampowered.com/',False),
 ]
 with concurrent.futures.ThreadPoolExecutor() as pool: list(pool.map(curl,tests))
finally: p.terminate();p.wait(timeout=3)
