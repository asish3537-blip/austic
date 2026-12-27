"use client";
import {useState} from "react";
import {UiText} from "./ui-language";
import {loadCheckout} from "./razorpay-payment";

type Result={razorpay_payment_id:string;razorpay_signature:string};
export function AsapServicePayment({id,refresh,reconcileOnly=false}:{id:string;refresh:()=>Promise<void>;reconcileOnly?:boolean}){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
  async function request(body:Record<string,unknown>){
    const response=await fetch("/api/asap/payment",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,id})});
    const result=await response.json();
    if(!response.ok)throw Error(result.error||"Payment unavailable.");
    if (result.paid) window.dispatchEvent(new Event("paustik-wallet-updated"));
    return result;
  }
  async function check(action:"wallet"|"reconcile"){
    setBusy(true);setMessage("");
    try{
      const data=await request({action});
      setMessage(data.paid?data.refunded?"Payment credited to Paustik Pay.":"Payment verified.":"Payment is still pending.");
      await refresh();
    }catch(error){setMessage(error instanceof Error?error.message:"Check payment again.");}
    finally{setBusy(false);}
  }
  async function pay(){
    setBusy(true);setMessage("");
    try{
      const data=await request({action:"checkout"});
      if(data.paid){await refresh();setBusy(false);return;}
      if(!/^rzp_live_/.test(data.key))throw Error("Live fee payment is unavailable.");
      await loadCheckout();
      if(!window.Razorpay)throw Error("Checkout unavailable.");
      const checkout=new window.Razorpay({
        key:data.key,amount:data.amount,currency:data.currency,order_id:data.providerOrderId,
        name:"PAUSTIK",image:window.location.origin+"/icons/pausstik-app-192.png",description:"ASAP Delivery service fee",theme:{color:"#28644c"},
        handler:async(result:Result)=>{
          try{const receipt=await request({action:"confirm",paymentId:result.razorpay_payment_id,signature:result.razorpay_signature});setMessage(receipt.paid?"Payment verified.":"Payment is still pending.");await refresh();}
          catch(error){setMessage(error instanceof Error?error.message:"Check payment again.");}
          finally{setBusy(false);}
        },
        modal:{ondismiss:()=>{setBusy(false);void refresh();}}
      });
      checkout.on("payment.failed",()=>{setMessage("Payment did not complete. Check payment before retrying.");});
      checkout.open();
    }catch(error){setMessage(error instanceof Error?error.message:"Could not open checkout.");setBusy(false);}
  }
  return <div className="sf-actions">
    {!reconcileOnly&&<><button type="button" className="button" disabled={busy} onClick={()=>void pay()}><UiText text="Pay service fee"/></button>
    <button type="button" className="button button-quiet" disabled={busy} onClick={()=>void check("wallet")}><UiText text="Use Paustik Pay"/></button></>}
    <button type="button" className="button button-quiet" disabled={busy} onClick={()=>void check("reconcile")}><UiText text="Check payment"/></button>
    {message&&<p role="status"><UiText text={message}/></p>}
  </div>;
}
