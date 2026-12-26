import type {Prisma} from "@/app/generated/prisma/client";
// Preserve the existing wallet ceiling and historic reservations.
const CREDIT_LIMIT_PAISE=4900;

type Tx=Prisma.TransactionClient;
const receiptId=(user:string,id:string)=>"asap-credit:"+user+":"+id;
export function asapCredit(availablePaise:number){
  if(!Number.isSafeInteger(availablePaise)||availablePaise<0)throw Error("Invalid available credit");
  return Math.min(availablePaise,CREDIT_LIMIT_PAISE);
}
// A receipt belongs to one sender and one shipment. Cancelled jobs cannot consume it.
// The original quote is retained across re-offers. Extra fare stays payable in cash.
export async function reserveAsap(tx:Tx,user:string,id:string,kind:"wallet"|"coins",paise:number){
  if(!paise||asapCredit(paise)!==paise)throw Error("Invalid reservation");
  await tx.checkoutReceipt.create({data:{id:receiptId(user,id),requestHash:id,response:{kind,paise}}});
}
export async function asapReservations(tx:Tx,user:string){
  const shipments=await tx.asapShipment.findMany({where:{senderId:user,redemptionId:null,discountPaise:{gt:0}},select:{id:true,status:true,discountPaise:true}});
  if(!shipments.length)return [];
  const receipts=await tx.checkoutReceipt.findMany({where:{id:{in:shipments.map(s=>receiptId(user,s.id))}},select:{id:true,response:true}});
  const byId=new Map(receipts.map(r=>[r.id,r.response]));
  return shipments.flatMap(s=>{
    const r=byId.get(receiptId(user,s.id)) as {kind:string;paise:number}|undefined;
    if(!r)return [];
    if((r.kind!=="coins"&&r.kind!=="wallet")||r.paise!==s.discountPaise)throw Error("Check ASAP reservation");
    return [{...s,kind:r.kind,paise:r.paise}];
  });
}
export async function heldWallet(tx:Tx,user:string){
  const rows=await asapReservations(tx,user);
  return rows.reduce((sum,r)=>r.kind==="wallet"&&r.status!=="CANCELLED"&&r.status!=="DELIVERED"?sum+r.paise:sum,0)/100;
}
// Called only after rider and handover verification, with the shipment and wallet locked.
export async function settleAsap(tx:Tx,row:{id:string;senderId:string;discountPaise:number}){
  const id=receiptId(row.senderId,row.id);
  const receipt=await tx.checkoutReceipt.findUnique({where:{id}});
  const r=receipt?.response as {kind:string;paise:number}|undefined;
  if(!r||r.paise!==row.discountPaise||!r.paise||asapCredit(r.paise)!==r.paise)throw Error("Missing ASAP reservation");
  if(r.kind==="coins")return;
  if(r.kind!=="wallet")throw Error("Invalid ASAP funding");
  await tx.walletLedgerEntry.create({data:{userId:row.senderId,reference:id,direction:"DEBIT",currency:"INR",amount:r.paise/100,description:"ASAP Delivery · "+row.id.slice(0,8),metadata:{shipmentId:row.id}}});
}
