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

test("installer CDN goes direct without bypassing other Roblox assets",()=>{
  const {FindProxyForURL: route}=vm.runInNewContext(pac+'; ({FindProxyForURL})');
  for(const h of ["setup.rbxcdn.com","SETUP.RBXCDN.COM."]){
    assert.equal(route("https://"+h+"/mac/arm64/studio.zip",h),"DIRECT");
  }
  for(const h of ["setup.rbxcdn.com.example.org","example.org"]){
    assert.equal(route("https://"+h,h),"DIRECT");
  }
  for(const h of ["tr.rbxcdn.com","www.roblox.com","auth.roblox.com"]){
    assert.equal(route("https://"+h,h),"PROXY 127.0.0.1:1081");
  }
});
