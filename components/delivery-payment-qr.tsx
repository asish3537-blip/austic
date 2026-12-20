"use client";
import {useState} from "react";
import QRCode from "qrcode";
import {useUiLanguage} from "./ui-language";

export function DeliveryPaymentQr({orderId,paid,due,ready,refresh,practice=false}:{orderId:string;paid:boolean;due:number;ready:boolean;refresh:()=>Promise<void>;practice?:boolean}){
 const {language}=useUiLanguage();
 const t=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const [qr,setQr]=useState("");const [error,setError]=useState("");
 if(paid)return <strong role="status">✓ {t("Payment verified · nothing to collect","भुगतान सत्यापित · कुछ लेना नहीं है","ଦେୟ ଯାଞ୍ଚ ହୋଇଛି · କିଛି ନେବାର ନାହିଁ")}</strong>;
 const url=practice?"https://paustik.in/pilot?pay="+encodeURIComponent(orderId)+"#practice-order-"+encodeURIComponent(orderId):"https://paustik.in/order-updates/"+encodeURIComponent(orderId);
 return <div className="profit-report"><strong>{t("Payment pending","भुगतान बाकी","ଦେୟ ବାକି")} {due>0&&`· ₹${(due/100).toFixed(2)}`}</strong>{ready&&<><p>{practice?t("Practice QR · Razorpay Test Mode only. Open the link to practise payment without a real UPI app.","अभ्यास QR · केवल Razorpay टेस्ट मोड। असली UPI ऐप के बिना भुगतान का अभ्यास करें।","ଅଭ୍ୟାସ QR · କେବଳ Razorpay ଟେଷ୍ଟ ମୋଡ୍। ପ୍ରକୃତ UPI ଆପ୍ ବିନା ଦେୟ ଅଭ୍ୟାସ କରନ୍ତୁ।"):t("Ask the customer to scan and pay Paustik securely by UPI. Complete handover after payment is verified.","ग्राहक से स्कैन कर UPI से पौष्टिक को भुगतान करने को कहें। पुष्टि के बाद डिलीवरी पूरी करें।","ଗ୍ରାହକଙ୍କୁ ସ୍କାନ୍ କରି UPI ରେ ପୌଷ୍ଟିକକୁ ଦେୟ ଦେବାକୁ କୁହନ୍ତୁ। ଯାଞ୍ଚ ପରେ ହସ୍ତାନ୍ତର କରନ୍ତୁ।")}</p><button type="button" className="button" onClick={async()=>{try{setQr(await QRCode.toDataURL(url,{width:240,margin:2}));setError("");}catch{setError(t("Could not create QR. Use the payment link.","QR नहीं बना। भुगतान लिंक खोलें।","QR ତିଆରି ହେଲା ନାହିଁ। ଦେୟ ଲିଙ୍କ୍ ଖୋଲନ୍ତୁ।"));}}}>{t("Show payment QR","भुगतान QR दिखाएँ","ଦେୟ QR ଦେଖାନ୍ତୁ")}</button>{qr&&<img src={qr} width={240} height={240} alt={t("Customer payment QR","ग्राहक भुगतान QR","ଗ୍ରାହକ ଦେୟ QR")}/>}<a href={url}>{t("Customer payment link","ग्राहक भुगतान लिंक","ଗ୍ରାହକ ଦେୟ ଲିଙ୍କ୍")}</a><button type="button" className="plain-button" onClick={()=>void refresh()}>{t("Refresh payment status","भुगतान स्थिति जाँचें","ଦେୟ ସ୍ଥିତି ଯାଞ୍ଚ କରନ୍ତୁ")}</button>{error&&<p role="alert">{error}</p>}</>}</div>;
}
