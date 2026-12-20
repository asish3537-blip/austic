"use client";
import {useState} from "react";
import {useUiLanguage} from "@/components/ui-language";
import {formatPaise as money,parseInr,redemptionQuote,refundAllocation,withdrawalCheck} from "@/lib/positive-pay-rules";

export function PayPractice({partner=false}:{partner?:boolean}){
 const {language}=useUiLanguage();
 const t=(en:string,hi:string,or:string)=>language==="hi"?hi:language==="or"?or:en;
 const [mode,setMode]=useState(partner?"withdraw":"shop");
 const [input,setInput]=useState("100");
 const [cash,setCash]=useState(0);
 const [points,setPoints]=useState(true);
 const [wallet,setWallet]=useState(true);
 const [cod,setCod]=useState(false);
 const [upi,setUpi]=useState(true);
 const [step,setStep]=useState("start");
 const [invalid,setInvalid]=useState(false);
 const reset=(m:string)=>{setMode(m);setInput("100");setCash(0);setPoints(true);setWallet(true);setCod(false);setStep("start");setInvalid(false)};
 const quote=redemptionQuote({mealPaise:12000,deliveryPaise:3000,points:1000,cashPaise:cash,requestedPoints:points?1000:0,requestedCashPaise:wallet?cash:0});
 const due=quote.gatewayPaise, source={points:quote.pointsApplied,walletPaise:quote.walletPaise,gatewayPaise:cod?0:due};
 const returned=refundAllocation(source,15000-(cod?due:0));
 const cashDue=cod&&due>0;
 const amount=<label>{t("Amount (₹)","राशि (₹)","ରାଶି (₹)")}<input inputMode="decimal" value={input} onChange={e=>{setInput(e.target.value);setInvalid(false)}}/></label>;
 const row=(label:string,value:string|number)=><div className="pp-line"><span>{label}</span><b>{value}</b></div>;
 const bank=t("Bank account","बैंक खाता","ବ୍ୟାଙ୍କ ଖାତା");
 const pay=t("Wallet","वॉलेट","ୱାଲେଟ୍");
 const coins=t("Reward points","रिवॉर्ड अंक","ପୁରସ୍କାର ପଏଣ୍ଟ");
 const withdraw=t("Withdrawal","निकासी","ଉଠାଣ");
 const practice=t("Practice only · No money moves. Examples reset when you leave.","केवल अभ्यास · कोई लेनदेन नहीं। पेज छोड़ने पर रीसेट होगा।","କେବଳ ଅଭ୍ୟାସ · କୌଣସି ଟଙ୍କା କାରବାର ହୁଏ ନାହିଁ। ପୃଷ୍ଠା ଛାଡ଼ିଲେ ରିସେଟ୍ ହେବ।");
 return <details className="pp-demo"><summary>Paustik Pay · {t("Practice checkout","चेकआउट का अभ्यास","ଚେକଆଉଟ୍ ଅଭ୍ୟାସ")}</summary>
 <div className="pp-body"><small>{practice}</small>
 {partner&&<div className="pp-tabs"><button type="button" aria-pressed={mode==="withdraw"} onClick={()=>reset("withdraw")}>{withdraw}</button><button type="button" aria-pressed={mode==="shop"} onClick={()=>reset("shop")}>{t("Checkout & COD","चेकआउट और नकद","ଚେକଆଉଟ୍ ଓ ନଗଦ")}</button></div>}
 {mode==="withdraw"?<>
 {row(t("Example available","उदाहरण शेष","ଉଦାହରଣ ବାଲାନ୍ସ"),money(step==="paid"?25000-cash:25000))}
 {row(t("Example minimum","उदाहरण न्यूनतम","ଉଦାହରଣ ସର୍ବନିମ୍ନ"),money(10000))}
 {step==="start"?<>{amount}<label>{t("Test destination","टेस्ट गंतव्य","ପରୀକ୍ଷା ଗନ୍ତବ୍ୟ")}<select value={upi?"upi":"bank"} onChange={e=>setUpi(e.target.value==="upi")}><option value="upi">UPI · ••••@example</option><option value="bank">{bank} · ••••1234</option></select></label>
 <button type="button" onClick={()=>{try{const n=parseInr(input);withdrawalCheck({amountPaise:n,feePaise:0,availablePaise:25000,minimumPaise:10000});setCash(n);setStep("review")}catch{setInvalid(true)}}}>{t("Review withdrawal","निकासी देखें","ଉଠାଣ ଯାଞ୍ଚ କରନ୍ତୁ")}</button>
 {invalid&&<small role="alert">{t("Enter ₹100 to ₹250 for this example.","₹100 से ₹250 दर्ज करें।","₹100 ରୁ ₹250 ଦିଅନ୍ତୁ।")}</small>}</>:<>
 {row(upi?"UPI ••••@example":bank+" ••••1234",money(cash))}
 {row(t("Example fee","उदाहरण शुल्क","ଉଦାହରଣ ଶୁଳ୍କ"),money(0))}
 {step==="review"?<button type="button" onClick={()=>setStep("paid")}>{t("Simulate payout","निकासी का अभ्यास","ଉଠାଣ ଅଭ୍ୟାସ")}</button>:<b role="status">{t("Simulation complete. No transfer.","अभ्यास पूरा। पैसे नहीं भेजे गए।","ଅଭ୍ୟାସ ସରିଲା। ଟଙ୍କା ପଠାଯାଇନାହିଁ।")}</b>}</>}
 </>:<>
 {row(pay,money(cash-(step==="order"||step==="paid"?source.walletPaise:0)))}
 {row(coins,1000-(step==="order"||step==="paid"?source.points:0))}
 {step==="start"?<>{amount}<button type="button" onClick={()=>{try{const n=parseInr(input);if(!n||n+cash>100000000)throw Error();setCash(cash+n);setInvalid(false)}catch{setInvalid(true)}}}>{t("Add test money","टेस्ट राशि जोड़ें","ପରୀକ୍ଷା ରାଶି ଯୋଡ଼ନ୍ତୁ")}</button>
 {invalid&&<small role="alert">{t("Check the amount","राशि जाँचें","ରାଶି ଯାଞ୍ଚ କରନ୍ତୁ")}</small>}
 {row(t("Meal ₹120 + delivery ₹30","भोजन ₹120 + डिलीवरी ₹30","ଖାଦ୍ୟ ₹120 + ଡେଲିଭରି ₹30"),money(15000))}
 <label><input type="checkbox" checked={points} onChange={e=>setPoints(e.target.checked)}/>{coins} · 100 = ₹1</label>
 <label><input type="checkbox" checked={wallet} onChange={e=>setWallet(e.target.checked)}/>{pay} · {money(quote.walletPaise)}</label>
 {due>0&&<label><input type="checkbox" checked={cod} onChange={e=>setCod(e.target.checked)}/>{t("Cash at delivery","डिलीवरी पर नकद","ଡେଲିଭରି ସମୟରେ ନଗଦ")}</label>}
 {row(cashDue?"COD":"Razorpay · Test",money(due))}
 <button type="button" onClick={()=>setStep("order")}>{t("Simulate checkout","चेकआउट का अभ्यास","ଚେକଆଉଟ୍ ଅଭ୍ୟାସ")}</button></>:step==="order"?<>
 {row(cashDue?"COD":"Razorpay · Test",money(due))}
 {cashDue&&<button type="button" onClick={()=>setStep("paid")}>{t("Rider · Simulate cash received","राइडर · नकद प्राप्ति का अभ्यास","ରାଇଡର୍ · ନଗଦ ପ୍ରାପ୍ତି ଅଭ୍ୟାସ")}</button>}
 <button type="button" onClick={()=>setStep("refund")}>{t("Simulate full cancellation","पूरी रद्दीकरण राशि देखें","ବାତିଲ ଫେରସ୍ତ ଦେଖନ୍ତୁ")}</button>
 </>:step==="refund"?<><b>{t("Example refund","रिफंड उदाहरण","ଫେରସ୍ତ ଉଦାହରଣ")}</b>
 {row(t("Original payment method","मूल भुगतान माध्यम","ମୂଳ ଦେୟ ମାଧ୍ୟମ"),money(returned.gatewayPaise))}{row(pay,money(returned.walletPaise))}{row(coins,returned.points)}
 {cashDue&&<small>{t("Uncollected cash cancelled.","बकाया नकद रद्द।","ବକେୟା ନଗଦ ବାତିଲ।")}</small>}</>:<b>{t("Cash received · Example","नकद मिला · उदाहरण","ନଗଦ ମିଳିଲା · ଉଦାହରଣ")} {money(due)}</b>}
 </>}
 <button type="button" className="pp-clear" onClick={()=>reset(mode)}>{t("Reset example","रीसेट करें","ରିସେଟ୍ କରନ୍ତୁ")}</button>
 </div></details>;
}
