import test from "node:test";
import assert from "node:assert/strict";
import https from "node:https";
import {EventEmitter} from "node:events";
import push from "web-push";

test("web push preserves encoded path and query without contacting a device", async t=>{
 let request;
 t.mock.method(https,"request",(options,respond)=>{
  request=options;
  const stream=new EventEmitter();
  stream.end=()=>{
   const response=Object.assign(new EventEmitter(),{statusCode:201,headers:{}});
   respond(response);
   response.emit("end");
  };
  return stream;
 });
 const endpoint="https://updates.push.services.mozilla.com/wpush/v2/a%2Fb?token=x%2By";
 await push.sendNotification({endpoint},null,{vapidDetails:{...push.generateVAPIDKeys(),subject:"https://paustik.in"}});
 assert.equal(request.hostname,"updates.push.services.mozilla.com");
 assert.equal(request.path,"/wpush/v2/a%2Fb?token=x%2By");
 assert.ok(request.headers.Authorization);
});
