import assert from "node:assert/strict";
import {test} from "node:test";
import vm from "node:vm";
import {robloxHost,pac} from "./hosts.mjs";
test("only Roblox HTTPS hosts go via relay",()=>{
  const sandbox={}; vm.runInNewContext(pac,sandbox);
  for(const h of ["roblox.com","ROBLOX.COM.","auth.roblox.com","tr.rbxcdn.com"]){
    assert.ok(robloxHost(h));
    assert.equal(sandbox.FindProxyForURL("https://"+h,h),"PROXY 127.0.0.1:1081");
  }
  for(const h of ["create.roblox.com","steam.com","evilroblox.com","roblox.com.test","127.0.0.1","http://roblox.com","bad_.roblox.com"]){
    assert.equal(robloxHost(h),null);
    assert.equal(sandbox.FindProxyForURL("https://"+h,h),"DIRECT");
  }
});
