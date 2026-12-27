import assert from'node:assert/strict';import{test}from'node:test';import fs from'node:fs';import vm from'node:vm';
test('service worker hides payload details and opens only its own inbox',async()=>{const handlers=new Map();let shown: {title:string;options:{body:string}} | undefined,opened='';const self={location:{origin:'https://paustik.example'},addEventListener:(type:string,fn:unknown)=>handlers.set(type,fn),registration:{showNotification:async(title:string,options:{body:string})=>{shown={title,options};}},clients:{matchAll:async()=>[],openWindow:async(url:string)=>{opened=url;}}};vm.runInNewContext(fs.readFileSync('public/sw.js','utf8'),{self,URL,Response});let work:Promise<unknown>=Promise.resolve();handlers.get('push')({data:{json:()=>({title:'Private order',body:'Private address',url:'https://evil.test',tag:'safe-tag'})},waitUntil:(p:Promise<unknown>)=>{work=p;}});await work;assert(shown);assert.equal(shown.title,'Paustik update');assert(!shown.options.body.includes('Private'));handlers.get('notificationclick')({notification:{close(){},data:{url:'https://evil.test'}},waitUntil:(p:Promise<unknown>)=>{work=p;}});await work;assert.equal(opened,'https://paustik.example/notifications');});

test("only confirmed actionable pickups raise an ASAP alert",async()=>{
  for (const mode of ["ready","offline","accepted","expired","denied","other"]) {
    let received = "";
    const handlers = new Map();
    const self = { addEventListener:(type:string,fn:unknown)=>handlers.set(type,fn),
      registration:{showNotification:async(title:string)=>{received=title;}} };
    const fetch=async()=>({ok:mode!=="denied",json:async()=>({
      area:{online:mode!=="offline"},available:mode==="expired"?[]:[{orderStatus:mode==="accepted"?"DELIVERY_ASSIGNED":"READY_FOR_PICKUP"}],assigned:[]
    })});
    vm.runInNewContext(fs.readFileSync("public/sw.js","utf8"),{self,URL,Response,AbortSignal,fetch});
    let work=Promise.resolve();
    handlers.get("push")({data:{json:()=>({event:mode==="other"?"update":"pickup-ready"})},waitUntil:(p:Promise<void>)=>{work=p;}});
    await work;
    assert.equal(received,mode==="ready"?"ASAP Delivery · Ready for pickup":"Paustik update");
  }
});

test("an upcoming job opens the rider dashboard without exposing private details",async()=>{
 const handlers=new Map();
 let result=["",""];
 const self={addEventListener:(kind:string,fn:unknown)=>handlers.set(kind,fn),
  registration:{showNotification:async(title:string,options:{data:{url:string}})=>{result=[title,options.data.url];}}};
 const fetch=async()=>({ok:true,json:async()=>({area:{online:true,pickupsOpen:false},available:[],assigned:[],upcoming:[{orderId:"private"}]})});
 vm.runInNewContext(fs.readFileSync("public/sw.js","utf8"),{self,URL,Response,AbortSignal,fetch});
 let work=Promise.resolve();
 handlers.get("push")({data:{json:()=>({event:"upcoming-offer"})},waitUntil:(p:Promise<void>)=>{work=p;}});
 await work;
 assert.deepEqual(result,["ASAP Delivery · Upcoming delivery","/delivery/dashboard"]);
});

test("nearby alert opens authenticated order tracking and rejects malformed links",async()=>{
 const handlers=new Map();let url="",opened="",work:Promise<unknown>=Promise.resolve();
 const self={location:{origin:"https://paustik.example"},addEventListener:(type:string,fn:unknown)=>handlers.set(type,fn),registration:{showNotification:async(_title:string,options:{data:{url:string}})=>{url=options.data.url;}},clients:{matchAll:async()=>[],openWindow:async(target:string)=>{opened=target;}}};
 vm.runInNewContext(fs.readFileSync("public/sw.js","utf8"),{self,URL,Response});
 const path="/order-updates/2dc88d77-cc7f-4d13-a579-c060370a2928";
 handlers.get("push")({data:{json:()=>({event:"delivery-nearby",url:path})},waitUntil:(p:Promise<unknown>)=>{work=p;}});await work;assert.equal(url,path);
 handlers.get("notificationclick")({notification:{close(){},data:{url}},waitUntil:(p:Promise<unknown>)=>{work=p;}});await work;assert.equal(opened,"https://paustik.example"+path);
 handlers.get("notificationclick")({notification:{close(){},data:{url:path+"?redirect=https://evil.test"}},waitUntil:(p:Promise<unknown>)=>{work=p;}});await work;assert.equal(opened,"https://paustik.example/notifications");
});
