import type {Prisma} from "@/app/generated/prisma/client";

// A purchase-credit reversal is separate from a provider refund and from meal earnings.
// Caller holds both the tip lock and the payer wallet lock inside this transaction.
export async function creditTip(tx:Prisma.TransactionClient,t:{kind:"kitchen"|"rider";id:string;payer:string;partner:string;gross:number;net:number;share:number;paymentId:string;mode:string;admin:string}){
 if(process.env.PAUSTIK_PAY_REFUND_CREDIT!=="true"||t.payer===t.partner||!Number.isSafeInteger(t.gross)||t.gross<100||t.net+t.share!==t.gross||t.share<0||t.net<=0)throw Error("TIP_CREDIT_REVIEW");
 if(t.mode==="test"&&(process.env.VERCEL_ENV||process.env.NODE_ENV==="production"||process.env.PAUSTIK_LOCAL_POSTGRES!=="true"||!["localhost","127.0.0.1","[::1]"].includes(new URL(process.env.DATABASE_URL!).hostname)))throw Error("TEST_CREDIT_DISABLED");
 if(t.mode!=="test"&&(t.mode!=="live"||process.env.VERCEL_ENV!=="production"))throw Error("MODE_REVIEW");
 const payer=await tx.user.findFirst({where:{id:t.payer,role:"CUSTOMER",status:"ACTIVE"},select:{id:true}});
 if(!payer)throw Error("PAYER_REVIEW");
 const metadata={tipId:t.id,partnerId:t.partner,paymentId:t.paymentId,mode:t.mode,consent:"purchase-only-v1",partnerReversalPaise:t.net,commissionReversalPaise:t.share};
 const credit=await tx.walletLedgerEntry.create({data:{userId:t.payer,reference:"tip-credit:"+t.mode+":"+t.paymentId,direction:"CREDIT",currency:"INR",amount:t.gross/100,description:"Paustik Pay · "+t.kind+" tip refund",metadata}});
 await tx.adminActivityLog.create({data:{adminId:t.admin,entityType:t.kind==="rider"?"RIDER_TIP":"KITCHEN_TIP",entityId:t.id,action:"TIP_PURCHASE_CREDIT",newValue:{...metadata,creditId:credit.id,amountPaise:t.gross}}});
}
