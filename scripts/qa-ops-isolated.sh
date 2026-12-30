set -eu
test "$VERCEL_PROJECT_ID" = prj_rim1WSvdhDbQfQtki84kvQeyalX0
test "$VERCEL_ENV" = preview
node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
const id=process.env.RAZORPAY_KEY_ID, secret=process.env.RAZORPAY_KEY_SECRET;
if(!/^rzp_test_[A-Za-z0-9]+$/.test(id)||!secret)throw Error("Test keys required");
const o="order_UIA0ErXdMa2Iap",p="pay_UIA0kJCvCeD95o",path="payments/"+p;
async function request(endpoint,body){
 const r=await fetch("https://api.razorpay.com/v1/"+endpoint,{method:body?"POST":"GET",redirect:"error",headers:{Authorization:"Basic "+Buffer.from(id+":"+secret).toString("base64"),"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
 const j=await r.json();
 if(!r.ok){console.log("QA response",endpoint,r.status,j.error?.code,j.error?.description?.slice(0,160),j.error?.source,j.error?.reason,j.error?.field);throw Error("Test provider response");}
 return j;
}
const order=await request("orders/"+o);
assert.ok(order.notes?.qa==="paustik-pr172"&&order.receipt.startsWith("qa172_")&&order.amount===1000&&order.currency==="INR");
const payment=await request(path);
console.log("QA payment",payment.status,payment.captured,payment.amount_refunded);
assert.ok(payment.order_id===o&&payment.id===p&&payment.captured&&payment.amount===1000&&payment.currency==="INR");
const records=await request(path+"/refunds?count=100");
console.log("QA existing refunds",records.count);
let refund=records.items[0];
if(!refund&&payment.status==="captured"&&!payment.amount_refunded)refund=await request(path+"/refund",{amount:1000,speed:"normal",receipt:"12b2d6f4-3b06-42b5-a45a-e4de368172ac"});
assert.ok(refund&&refund.receipt==="12b2d6f4-3b06-42b5-a45a-e4de368172ac"&&refund.payment_id===p&&refund.amount===1000);
for(let i=0;i<10;i++){
 const f=await request(path+"/refunds/"+refund.id);
 const final=await request(path);
 console.log("QA reconciliation",f.id,f.status,final.status,final.amount_refunded);
 if(f.status==="processed"&&final.status==="refunded"&&final.amount_refunded===1000)break;
 await new Promise(r=>setTimeout(r,2000));
}
NODE
