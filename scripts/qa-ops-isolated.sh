set -eu
test "$VERCEL_PROJECT_ID" = prj_rim1WSvdhDbQfQtki84kvQeyalX0
test "$VERCEL_ENV" = preview
node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
const id=process.env.RAZORPAY_KEY_ID, secret=process.env.RAZORPAY_KEY_SECRET;
if(!/^rzp_test_[A-Za-z0-9]+$/.test(id)||!secret)throw Error("Test keys required");
const o="order_UIA0ErXdMa2Iap",p="pay_UIA0kJCvCeD95o",path="payments/"+p;
async function request(endpoint,body){
 const r=await fetch("https://api.razorpay.com/v1/"+endpoint,{method:body?"POST":"GET",redirect:"error",headers:{Authorization:"Basic "+Buffer.from(id+":"+secret).toString("base64"),"Content-Type":"application/json",...(body?{"X-Refund-Idempotency":"paustik-order-refund-"+body.receipt}:{})},body:body?JSON.stringify(body):undefined});
 const j=await r.json();
 if(!r.ok){console.log("QA response",endpoint,r.status,j.error?.code,j.error?.description?.slice(0,160));throw Error("Test provider response");}
 return j;
}
const order=await request("orders/"+o);
assert.ok(order.notes?.qa==="paustik-pr172"&&order.receipt.startsWith("qa172_")&&order.amount===1000&&order.currency==="INR");
const payment=await request(path);
console.log("QA payment",payment.status,payment.captured,payment.amount_refunded);
assert.ok(payment.order_id===o&&payment.id===p&&payment.captured&&payment.amount===1000&&payment.currency==="INR");
for(const [amount,receipt] of [[100,"383250de-bcc8-4404-8a82-39103f1a6bce"],[900,"18215678-a2af-40b9-93e6-44591c014ccd"]]){
 const current=await request(path);
 const records=await request(path+"/refunds?count=100");
 console.log("QA existing refunds",records.count,current.amount_refunded);
 if(current.amount_refunded===1000)break;
 let refund=records.items.find(r=>r.receipt===receipt);
 if(!refund){
 assert.ok(current.amount_refunded===(amount===100?0:100)&&records.count===(amount===100?0:1));
 refund=await request(path+"/refund",{amount,speed:"normal",receipt});
 }
 assert.ok(refund.payment_id===p&&refund.amount===amount&&refund.receipt===receipt);
 for(let i=0;i<8;i++){
 const f=await request(path+"/refunds/"+refund.id);
 const final=await request(path);
 console.log("QA reconciliation",f.id,f.status,final.status,final.amount_refunded);
 if(f.status==="processed")break;
 await new Promise(r=>setTimeout(r,2000));
 }
}
NODE
