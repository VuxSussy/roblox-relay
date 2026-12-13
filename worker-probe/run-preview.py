import http.client,json,subprocess,secrets,time,os,signal,tempfile,socket,pathlib,urllib.request,urllib.error,re
token=secrets.token_hex(24)
with socket.socket() as s:
 s.bind(('127.0.0.1',0));port=s.getsockname()[1]
secretfile=pathlib.Path(".dev.vars")
with secretfile.open("x") as f:
 os.chmod(secretfile,0o600); f.write('PROBE_KEY='+token+'\n')
try:
 with tempfile.TemporaryFile() as log:
  p=subprocess.Popen(['npm','exec','--offline','--yes','--package=wrangler@4.92.0','--','wrangler','dev','--remote','--ip','127.0.0.1','--port',str(port)],stdout=log,stderr=log,start_new_session=True)
  def logs(): return os.pread(log.fileno(),65536,0).decode(errors='replace')
  try:
   deadline=time.monotonic()+40
   url=f'http://127.0.0.1:{port}/probe'
   opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
   while time.monotonic()<deadline and p.poll() is None:
    if not ('Ready on' in logs() or 'Ready on' in logs().replace('ready','Ready')):
     time.sleep(.35);continue
    try:
     with opener.open(urllib.request.Request(url,data=b'',headers={'Authorization':'Bearer '+token}),timeout=12) as resp:
      print(resp.status,resp.read(2500).decode());break
    except urllib.error.HTTPError as e:
     print('Preview request HTTP',e.code);print(e.read(1200).decode(errors='replace'));break
    except (urllib.error.URLError,TimeoutError,http.client.HTTPException):
     time.sleep(.35)
   else: print('Preview did not become ready')
   data=logs()
   print(re.sub(r'(?i)([a-z0-9]{24,}|https?://[^\s]+)', '[redacted]', data)[-5500:])
  finally:
   try: os.killpg(p.pid,signal.SIGTERM);p.wait(timeout=4)
   except ProcessLookupError: pass
   except subprocess.TimeoutExpired: os.killpg(p.pid,signal.SIGKILL)
finally: secretfile.unlink(missing_ok=True)
