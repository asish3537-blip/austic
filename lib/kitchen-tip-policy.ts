export const MIN_KITCHEN_TIP_PAISE=100,MAX_KITCHEN_TIP_PAISE=50000;
export function splitKitchenTip(grossPaise:number){
 if(!Number.isSafeInteger(grossPaise)||grossPaise<MIN_KITCHEN_TIP_PAISE||grossPaise>MAX_KITCHEN_TIP_PAISE)throw Error("Invalid tip amount.");
 const platformPaise=Math.floor((grossPaise+5)/10);
 return {grossPaise,kitchenPaise:grossPaise-platformPaise,platformPaise};
}
export function tipMoney(paise:number){return "₹"+(paise/100).toFixed(2);}
export function parseTipPaise(value:string){const m=value.trim().match(/^(\d{1,3})(?:\.(\d{1,2}))?$/);if(!m)return null;const n=Number(m[1])*100+Number((m[2]??"").padEnd(2,"0"));return n>=100&&n<=50000?n:null;}
export function maskTipUpi(value:string){const [n,bank]=value.split("@");return n.slice(0,2)+"•••@"+bank;}
export function tipAvailable(t:{paymentStatus:string;refundedPaise:number;refundRequestedAt:unknown;disputedAt:unknown}){return t.paymentStatus==="CAPTURED"&&t.refundedPaise===0&&!t.refundRequestedAt&&!t.disputedAt;}
export function tipCanRefund(t:{paymentStatus:string;refundedPaise:number;disputedAt:unknown;payoutStatus:string}){return t.paymentStatus==="CAPTURED"&&t.refundedPaise===0&&!t.disputedAt&&["NONE","REQUESTED","REJECTED","NO_DEBIT","REVERSED"].includes(t.payoutStatus);}
export type TipMode="test"|"live";
export function tipEnvironment(env:Record<string,string|undefined>,provider:{id:string;secret:string}|null){
 const key=env.MOTHER_TIP_UPI_ENCRYPTION_KEY??"";
 if(!provider||!env.RAZORPAY_WEBHOOK_SECRET?.trim()||! /^[0-9a-fA-F]{64}$/.test(key))return null;
 if(provider.id.startsWith("rzp_live_")&&env.VERCEL_ENV==="production")return {mode:"live" as const,keyHex:key};
 if(env.MOTHER_TIPS_TEST_ENABLED!=="true"||env.VERCEL_ENV||env.NODE_ENV==="production"||env.PAUSTIK_LOCAL_POSTGRES!=="true"||!provider.id.startsWith("rzp_test_"))return null;
 try{const db=new URL(env.DATABASE_URL??"");if(!["localhost","127.0.0.1","[::1]"].includes(db.hostname)||!db.pathname.endsWith("_test"))return null;}catch{return null;}
 return {mode:"test" as const,keyHex:key};
}

export function tipPaymentLabel(t:{paymentStatus:string;refundRequested:boolean;disputed:boolean}){
 if(t.paymentStatus==="WALLET_CREDITED")return "Tip credited to Paustik Pay";
 if(t.paymentStatus==="REFUNDED")return "Tip refunded";
 if(t.paymentStatus==="REVIEW"||t.disputed)return "Tip under review";
 if(t.refundRequested||t.paymentStatus==="REFUND_PENDING")return "Tip refund under review";
 return t.paymentStatus==="CAPTURED"?"Tip received":"Tip payment pending";
}
export function tipPayoutLabel(status:string){return ({NONE:"No payout requested",REQUESTED:"Payout requested",CLAIMED:"Payout claimed for review",PAID:"Payout recorded",REJECTED:"Payout declined",NO_DEBIT:"No debit confirmed",REVERSED:"Payout reversed"} as Record<string,string>)[status]??"Tip under review";}
