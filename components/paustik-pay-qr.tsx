"use client";
import {useEffect,useState} from "react";
import {useUiLanguage} from "./ui-language";

export function PaustikPayQr({orderId,amount,rider=false,refresh}:{orderId:string;amount:number;rider?:boolean;refresh?:()=>Promise<void>}){
 const {language}=useUiLanguage();
 const w=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const [qr,setQr]=useState<{url:string;until:number;order:string;amount:number}|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{if(!qr)return;const timer=setTimeout(()=>setQr(null),Math.max(0,qr.until-Date.now()));return()=>clearTimeout(timer)},[qr]);
 if(process.env.NEXT_PUBLIC_PAUSTIK_PAY_QR!=="true")return null;
 async function run(file?:File){
  if(busy||rider!==!!file)return;
  setBusy(true);setMessage("");setQr(null);
  try{
   let token="";
   if(file){
    if(file.size>6000000||!file.type.startsWith("image/"))throw Error();
    const bitmap=await createImageBitmap(file,{resizeWidth:900});
    try{
     if(bitmap.height>2600)throw Error();
     const c=document.createElement("canvas");c.width=bitmap.width;c.height=bitmap.height;
     const ctx=c.getContext("2d")!;ctx.drawImage(bitmap,0,0);
     const jsQR=(await import("jsqr")).default;
     token=jsQR(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data??"";
     if(!token.startsWith("PP1."))throw Error();
    }finally{bitmap.close()}
   }
   const r=await fetch("/api/customer/order-wallet",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId,amountPaise:amount,...(rider?{token}:{issueQr:true})})});
   const d=await r.json();if(!r.ok)throw Error();
   if(rider){if(!d.paid)throw Error();setMessage(w("Payment verified","भुगतान सत्यापित","ଦେୟ ଯାଞ୍ଚ ହେଲା"));await refresh?.()}
   else{if(!d.token)throw Error();setQr({url:await (await import("qrcode")).default.toDataURL(d.token,{width:235,margin:3}),until:d.expires,order:orderId,amount})}
  }catch{setMessage(w("Refresh the order and verify payment before handover.","ऑर्डर रीफ़्रेश करें और देने से पहले भुगतान जाँचें।","ଅର୍ଡର ରିଫ୍ରେସ୍ କରି ଦେବା ପୂର୍ବରୁ ଦେୟ ଯାଞ୍ଚ କରନ୍ତୁ।"))}
  finally{setBusy(false)}
 }
 return <div>{rider?<label>{w("Scan customer’s Paustik Pay QR","ग्राहक का Paustik Pay QR स्कैन करें","ଗ୍ରାହକଙ୍କ Paustik Pay QR ସ୍କାନ କରନ୍ତୁ")}<input type="file" accept="image/*" capture="environment" disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void run(f)}}/></label>:<>
 <button type="button" className="button button-quiet" disabled={busy} onClick={()=>void run()}>{w("Authorize wallet QR","वॉलेट QR अधिकृत करें","ୱାଲେଟ୍ QR ଅନୁମୋଦନ କରନ୍ତୁ")} · ₹{(amount/100).toFixed(2)}</button>
 {qr&&qr.order===orderId&&qr.amount===amount&&<figure><img src={qr.url} width={235} height={235} alt="Paustik Pay QR"/><figcaption>{w("Show only to your assigned rider. Valid for 60 seconds.","केवल अपने राइडर को दिखाएँ। 60 सेकंड तक मान्य।","କେବଳ ନିଜ ରାଇଡରଙ୍କୁ ଦେଖାନ୍ତୁ। ୬୦ ସେକେଣ୍ଡ ପାଇଁ ବୈଧ।")}</figcaption></figure>}</>}{message&&<p role="status">{message}</p>}</div>
}
