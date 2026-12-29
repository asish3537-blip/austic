import {notFound} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {tipConfig} from "@/lib/rider-tips";
import {prisma} from "@/lib/prisma";
import {manualConfig} from "@/lib/manual-upi";
import {TipSandbox} from "@/components/tip-sandbox";
export const dynamic="force-dynamic";
export default async function TipSandboxPage(){
 const cfg=tipConfig(),user=await getCurrentUser();
 if(!cfg||!user||user.status!=="ACTIVE")notFound();
 if(user.role==="ADMIN"){
  const tips=await prisma.riderTipPayment.findMany({where:{providerMode:"test"},orderBy:{createdAt:"desc"},take:50,select:{id:true,status:true,amountPaise:true,riderNetPaise:true,platformSharePaise:true,testWithdrawalId:true,testFeePaise:true,testTaxPaise:true}});
  const withdrawals=await prisma.riderTipTestWithdrawal.findMany({where:{id:{in:tips.flatMap(t=>t.testWithdrawalId?[t.testWithdrawalId]:[])}},select:{id:true,status:true,simulatedReceipt:true}});
  return <main className="section"><h1>Rider tips · sandbox only</h1><p>No live money. Reconcile held test captures before refunding.</p><TipSandbox role="ADMIN" limit={cfg.limit} deliveries={[]} tips={tips.map(t=>({...t,withdrawal:withdrawals.find(w=>w.id===t.testWithdrawalId)}))} manualEnabled={Boolean(manualConfig())}/></main>;
 }
 if(!["CUSTOMER","MOTHER","DELIVERY_AGENT"].includes(user.role))notFound();
 const meal=await prisma.delivery.findMany({where:{status:"DELIVERED",deliveredAt:{not:null},agentId:{not:null},order:{status:"DELIVERED",paymentStatus:"CAPTURED",...(user.role==="CUSTOMER"?{customerId:user.id}:user.role==="MOTHER"?{mother:{userId:user.id}}:{})},...(user.role==="DELIVERY_AGENT"?{agent:{userId:user.id}}:{})},select:{id:true,order:{select:{orderNumber:true}}},take:50,orderBy:{deliveredAt:"desc"}});
 const asap=user.role==="MOTHER"?[]:await prisma.asapShipment.findMany({where:{status:"DELIVERED",cashReceivedAt:{not:null},courierId:{not:null},serviceFeeRefundedAt:null,OR:[{serviceFeePaise:0},{serviceFeeCapturedAt:{not:null}}],...(user.role==="CUSTOMER"?{senderId:user.id}:{courier:{userId:user.id}})},select:{id:true},take:50,orderBy:{updatedAt:"desc"}});
 return <main className="section"><h1>Rider tips · sandbox only</h1><p>Only completed eligible deliveries. Optional test payment, maximum ₹{cfg.limit/100}. Rider receives 90%; Paustik retains 10% before provider fees.</p><TipSandbox role={user.role} limit={cfg.limit} deliveries={[...meal.map(d=>({id:d.id,kind:"MEAL" as const,label:d.order.orderNumber})),...asap.map(d=>({id:d.id,kind:"ASAP" as const,label:"ASAP "+d.id.slice(0,8)}))]} tips={[]} manualEnabled={Boolean(manualConfig())}/></main>;
}
