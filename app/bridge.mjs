import http from "node:http";
import { connect as tcpConnect } from "node:net";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import WebSocket from "ws";
import { robloxHost,pac,installerHost } from "./hosts.mjs";
import { readRelayConfig, relayConfigDirectory } from "./relay-config.mjs";
const backgroundId=process.argv[2]==="--background" ? process.argv[3] : undefined;
const statePath=join(relayConfigDirectory,"background.json");
function backgroundEnabled(){
  try{return JSON.parse(readFileSync(statePath,"utf8")).id===backgroundId;}
  catch{return false;}
}
if(process.argv[2]==="--background" && (!backgroundId || !backgroundEnabled())) process.exit(0);
const {worker,key}=readRelayConfig();
const base=new URL(worker);
if(base.protocol!=="https:" || !base.hostname.endsWith(".workers.dev") || base.username || base.password || !/^[0-9a-f]{64}$/.test(key)) throw new Error("Invalid relay configuration");
const port=backgroundId ? 1081 : Number(process.env.ROBLOX_RELAY_PORT ?? 1081);
if (![1081,1082].includes(port)) throw new Error("Invalid loopback port");
const maxConnections=64;
let active=0;
export const listener=http.createServer((req,res)=>{
  if(req.method==="GET"&&req.url==="/roblox.pac"){
    if(backgroundId) res.setHeader("X-Roblox-Relay-Instance",backgroundId);
    res.writeHead(200,{"Content-Type":"application/x-ns-proxy-autoconfig","Cache-Control":"no-store"});
    res.end(pac.replace("127.0.0.1:1081","127.0.0.1:"+port));
  }else{res.writeHead(404);res.end();}
});
const connections=new Set();
listener.on("connection",socket=>{
  connections.add(socket);
  socket.once("close",()=>connections.delete(socket));
});
export function stopRelay(){
  listener.close();
  for(const socket of connections) socket.destroy();
}
if(backgroundId){
  const monitor=setInterval(()=>{
    if(!backgroundEnabled()) stopRelay();
  },1000);
  monitor.unref();
}
listener.on("connect",(req,client,head)=>{
  client.on("error",()=>{});
  const m=/^([a-zA-Z0-9.-]+):443$/.exec(req.url??"");
  const name=m&&robloxHost(m[1]);
  if(!name) return client.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
  if(active>=maxConnections) return client.end("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");
  active++;
  client.pause();
  // Older PAC decisions may be cached by the OS. Keep this one host off the Worker anyway.
  if(name===installerHost){
    const upstream=tcpConnect({host:installerHost,port:443});
    let established=false;
    const deadline=setTimeout(()=>upstream.destroy(new Error("Installer CDN connection timeout")),8000);
    client.once("close",()=>{active--;clearTimeout(deadline);upstream.destroy();});
    upstream.once("error",()=>{
      if(established) client.destroy();
      else client.end("HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n");
    });
    upstream.once("connect",()=>{
      clearTimeout(deadline);
      established=true;
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      if(head.length) upstream.write(head);
      upstream.setTimeout(90000,()=>upstream.destroy(new Error("Installer CDN idle timeout")));
      client.pipe(upstream);
      upstream.pipe(client);
      client.resume();
    });
    return;
  }
  const u=new URL("/tunnel",base);
  u.protocol="wss:";
  u.searchParams.set("host",name);
  const socket=new WebSocket(u,{headers:{Authorization:"Bearer "+key},maxPayload:65536,perMessageDeflate:false,handshakeTimeout:8000,followRedirects:false});
  let established=false,finished=false;
  const timer=setTimeout(()=>close(false),12000);
  function close(clean){
    if(finished)return;
    finished=true;active--;clearTimeout(timer);
    if(socket.readyState===WebSocket.OPEN || socket.readyState===WebSocket.CONNECTING) socket.terminate();
    if(!client.destroyed){
      if(!established)client.end("HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n");
      else if(clean)client.end();else client.destroy();
    }
  }
  function send(chunk){
    if(finished||socket.readyState!==WebSocket.OPEN)return;
    if(socket.bufferedAmount>2*1024*1024)return close(false);
    client.pause();
    let outstanding=Math.ceil(chunk.length/65536);
    for(let i=0;i<chunk.length;i+=65536) socket.send(chunk.subarray(i,i+65536),err=>{
      if(err)close(false);else if(--outstanding===0&&!finished)client.resume();
    });
  }
  socket.on("message",(message,binary)=>{
    if(!established){
      if(binary||message.toString()!=="ready")return close(false);
      established=true;clearTimeout(timer);
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      client.on("data",send);
      client.setTimeout(90000,()=>close(true));
      if(head.length)send(head);else client.resume();
    }else if(!binary)close(false);
    else if(!client.write(message)&&client.writableLength>2*1024*1024)close(false);
  });
  socket.on("error",()=>close(false));
  socket.on("close",code=>close(code===1000));
  client.on("close",()=>close(true));
});
listener.listen(port,"127.0.0.1",()=>console.log("Roblox web relay ready"));
