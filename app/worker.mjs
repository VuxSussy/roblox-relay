import { connect } from "cloudflare:sockets";
import { robloxHost } from "./hosts.mjs";

function equal(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export default {
  fetch(req, env, ctx) {
    const u=new URL(req.url);
    if (req.method!=="GET" || !equal(req.headers.get("authorization"), "Bearer "+env.RELAY_KEY) || !env.RELAY_KEY)
      return new Response(null,{status:404});
    if(u.pathname==="/health") return Response.json({ok:true});
    const host=robloxHost(u.searchParams.get("host"));
    if (u.pathname!=="/tunnel" || req.headers.get("upgrade")?.toLowerCase()!=="websocket" || !host)
      return new Response(null,{status:400});
    const [client,server]=Object.values(new WebSocketPair());
    server.binaryType="arraybuffer";
    server.accept();
    let upstream,writer,finished=false,ready=false,queued=0,egress=0,ingress=0;
    const max=64*1024*1024;
    const deadline=setTimeout(()=>finish(1000,"expired"),300000);
    function finish(code=1000,why="done") {
      if(finished)return;
      finished=true;
      clearTimeout(deadline);
      try{server.close(code,why)}catch{}
      try{upstream?.close().catch(()=>{})}catch{}
    }
    let write=Promise.resolve();
    server.addEventListener("message",ev=>{
      if(!ready||!(ev.data instanceof ArrayBuffer)||ev.data.byteLength>65536) return finish(1008,"bad frame");
      const bytes=ev.data.byteLength;
      ingress+=bytes; queued+=bytes;
      if(ingress>max||queued>2*1024*1024) return finish(1009,"limit");
      write=write.then(()=>writer.write(ev.data)).then(()=>{queued-=bytes}).catch(()=>finish(1011,"write"));
    });
    server.addEventListener("close",()=>finish());
    server.addEventListener("error",()=>finish(1011,"websocket"));
    ctx.waitUntil((async()=>{
      const opening=setTimeout(()=>finish(1011,"timeout"),7000);
      try{
        upstream=connect({hostname:host,port:443});
        await upstream.opened;
        clearTimeout(opening);
        if(finished) return;
        writer=upstream.writable.getWriter();
        ready=true;
        server.send("ready");
        const reader=upstream.readable.getReader();
        while(!finished){
          const {done,value}=await reader.read();
          if(done)break;
          egress+=value.byteLength;
          if(egress>max){finish(1009,"limit");break;}
          for(let i=0;i<value.length;i+=65536) server.send(value.subarray(i,i+65536));
        }
        finish();
      }catch{finish(1011,"upstream");}
      finally{clearTimeout(opening);}
    })());
    return new Response(null,{status:101,webSocket:client});
  }
};
