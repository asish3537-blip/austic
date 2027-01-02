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

test("device alert gets personalized copy only from the authenticated endpoint and opens the validated update",async()=>{
 const id="11111111-1111-4111-8111-111111111111",path="/notifications/open/"+id;
 for(const mode of ["owner","unauthorized","unsafe-url","offline"]){
  type WorkerEvent={data?:{json:()=>unknown};notification?:{close:()=>void;data:{url:string}};waitUntil:(p:Promise<void>)=>void};
  const handlers=new Map<string,(event:WorkerEvent)=>void>();let shown:{title:string;options:{body:string;data:{url:string}}}|undefined,opened="";
  const self={location:{origin:"https://paustik.example"},addEventListener:(k:string,fn:(event:WorkerEvent)=>void)=>handlers.set(k,fn),registration:{showNotification:async(title:string,options:{body:string;data:{url:string}})=>{shown={title,options}}},clients:{matchAll:async()=>[],openWindow:async(url:string)=>{opened=url}}};
  const fetch=async(url:string,opts:{credentials:string;cache:string})=>{assert.equal(url,"/api/notifications/device?id="+id);assert.equal(opts.credentials,"same-origin");assert.equal(opts.cache,"no-store");if(mode==="offline")throw Error("offline");return {ok:mode!=="unauthorized",json:async()=>({title:"Paustik · Your order has been placed",body:"Tap to view details.",url:mode==="unsafe-url"?"https://evil.test":path})}};
  vm.runInNewContext(fs.readFileSync("public/sw.js","utf8"),{self,URL,Response,AbortSignal,fetch});let work=Promise.resolve();
  handlers.get("push")!({data:{json:()=>({notificationId:id,title:"Untrusted title",body:"Private address",url:"https://evil.test"})},waitUntil:(p:Promise<void>)=>{work=p}});await work;
  assert(shown);assert.equal(shown.title,mode==="owner"?"Paustik · Your order has been placed":"Paustik update");assert(!shown.options.body.includes("Private"));
  handlers.get("notificationclick")!({notification:{close(){},data:shown.options.data},waitUntil:(p:Promise<void>)=>{work=p}});await work;
  assert.equal(opened,"https://paustik.example"+(mode==="owner"?path:"/notifications"));
 }
});
