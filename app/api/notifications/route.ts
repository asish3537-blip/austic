import {receiptKinds} from "@/lib/meal-email-policy";
import { loadActiveWork } from "@/lib/active-work";
import { postcodeWatchKind } from "@/lib/postcode-availability";
import {sendPendingOrderEmails} from "@/lib/order-email";
import { after, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rejectCrossOrigin } from "@/lib/http";
import { sendPendingPush } from "@/lib/web-push";
import { customerForPreferences, customerEmailSettings, saveCustomerEmailSettings } from "@/lib/customer-email-journey";
import { customerEmailConsentKinds } from "@/lib/customer-email-kinds";
import { readBoundedBody } from "@/lib/request-body";
import { z } from "zod";
import {notificationDestinations} from "@/lib/notification-destinations";
import {notificationTarget,uuidPattern} from "@/lib/notification-target";
import {languagePreferenceKind} from "@/lib/account-language";
import { privateContactConsentKind } from "@/lib/order-calling";
export const dynamic = "force-dynamic";
const hiddenKinds = [...receiptKinds,"DEMO",postcodeWatchKind,privateContactConsentKind,languagePreferenceKind,...customerEmailConsentKinds];
const inboxPageSize = 30;
export async function GET(request: Request) {
  const user = await getCurrentUser(); if (!user || user.status !== "ACTIVE") return NextResponse.json({ error: "Sign in first." }, { status: 403 });
  if (request && new URL(request.url).searchParams.get("emailPreferences") === "1") {
    const customerId=await customerForPreferences(user);
    if (!customerId) return NextResponse.json({ error: "Customer access required." }, { status: 403 });
    const { orders,offers } = await customerEmailSettings(customerId);
    return NextResponse.json({ orders,offers }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const params = new URL(request.url).searchParams;
  const ordersHref=user.role==="MOTHER"?"/mother/dashboard#incoming-orders":user.role==="DELIVERY_AGENT"?"/delivery/dashboard#delivery-route":user.role==="ADMIN"?"/admin/orders":"/customer/orders";
  // Orders-only retrieval does not load, mark or deliver any notifications.
  if(params.get("ordersOnly")==="1"){
    const activeWork=await (user.role==="DELIVERY_AGENT"&&params.get("includeOffers")==="1"?loadActiveWork(user,false):loadActiveWork(user,true)).catch(()=>null);
    return NextResponse.json({activeWork,ordersHref},{status:activeWork===null?503:200,headers:{"Cache-Control":"private, no-store"}});
  }
  const summary = params.get("summary")==="1";
  const inbox = { userId:user.id, kind:{notIn:hiddenKinds} };
  const cursorId = params.get("before");
  const cursor = cursorId && uuidPattern.test(cursorId) ? await prisma.notification.findFirst({
    where:{...inbox,id:cursorId},select:{id:true},
  }) : null;
  if (cursorId && !cursor) return NextResponse.json({error:"Update page expired. Refresh to try again."},{status:400});
  const [page, unread, activeWork] = await Promise.all([
    prisma.notification.findMany({
      where:{...inbox,...(params.get("view")==="new"?{readAt:null}:{})},
      ...(cursor?{cursor:{id:cursor.id},skip:1}:{}),
      orderBy:[{createdAt:"desc"},{id:"desc"}],take:inboxPageSize+1,
      select:{id:true,title:true,body:true,kind:true,entityId:true,createdAt:true,readAt:true},
    }),
    prisma.notification.count({where:{...inbox,readAt:null}}),
    params.get("active")==="1"&&!cursor&&!summary ? loadActiveWork(user).catch(()=>null) : undefined,
  ]);
  const items=page.slice(0,inboxPageSize);
  const nextCursor=page.length>inboxPageSize ? items.at(-1)?.id : null;
  if (!cursor) after(async () => {await Promise.allSettled([sendPendingPush([user.id]),sendPendingOrderEmails([user.id])]);});

  const destinations=summary?new Map():await notificationDestinations(user,items);
  const planIds=user.role==="CUSTOMER"&&!summary?items.flatMap(n=>n.kind==="MEAL_PLAN"&&n.entityId&&uuidPattern.test(n.entityId)?[n.entityId]:[]):[];
  const plans=planIds.length?await prisma.subscription.findMany({
    where:{customerId:user.id,id:{in:planIds}},
    select:{id:true,orders:{where:{customerId:user.id},orderBy:{scheduledFor:"asc"},select:{
      scheduledFor:true,status:true,paymentStatus:true,weeklyPaymentDueAt:true,
      items:{select:{mealName:true,quantity:true}}
    }}}
  }):[];
  const summaries=new Map(plans.map(plan=>[plan.id,plan.orders.map(day=>{
    const pending=day.paymentStatus==="PENDING"&&!["CANCELLED","FAILED","DELIVERED"].includes(day.status);
    return {when:day.scheduledFor.toISOString(),meal:day.items.map(item=>item.quantity+" × "+item.mealName).join(", "),
      status:day.status,payment:day.paymentStatus,due:pending?day.weeklyPaymentDueAt?.toISOString():undefined};
  })]));
  function currentPlan(id:string){
    const planDays=summaries.get(id)!;
    const pending=planDays.some(d=>d.due);
    const closed=planDays.length>0&&planDays.every(d=>["CANCELLED","FAILED","DELIVERED"].includes(d.status));
    return {planDays,href:"/customer/orders?plans=1#plan-"+id,
      title:closed?"Meal plan history":pending?"Meal plan reserved · payment pending":"Your meal plan is subscribed",
      body:pending?"Pay in Orders before the deadline for each meal.":"View your selected meals and delivery dates."};
  }
  const linkedItems=items.map(item=>({...item,...(item.kind==="KITCHEN_DAY"&&user.role==="MOTHER"?{href:"/mother/dashboard#incoming-orders"}:{}),...(item.kind==="MEAL_PLAN" && item.entityId && summaries.has(item.entityId)
    ?currentPlan(item.entityId):{}),...(item.kind==="PAYOUT"?{href:user.role==="ADMIN"?"/admin/earnings#weekly-payouts":user.role==="MOTHER"?"/mother/dashboard#partner-payouts":"/delivery/dashboard#partner-payouts"}:{}),...(item.kind==="AREA_AVAILABLE"?{href:"/customer/dashboard#customer-discover"}:{}),...(item.entityId&&["ORDER","PAYMENT","DELIVERY","SYSTEM"].includes(item.kind)&&!/\bASAP\b|scoofoo|\bSF-/i.test(item.title+" "+item.body)?destinations.get(item.entityId)??notificationTarget(user.role):{})}));
  return NextResponse.json({ items:linkedItems, unread,ordersHref,nextCursor,activeWork }, { headers: { "Cache-Control": "private, no-store" } });
}
export async function POST(request: Request) {
  const blocked = rejectCrossOrigin(request); if (blocked) return blocked;
  const user = await getCurrentUser(); if (!user || user.status !== "ACTIVE") return NextResponse.json({ error: "Sign in first." }, { status: 403 });
  if (new URL(request.url).searchParams.get("emailPreferences") === "1") {
    const customerId=await customerForPreferences(user);
    if (!customerId) return NextResponse.json({ error: "Customer access required." }, { status: 403 });
    const raw = await readBoundedBody(request, 512).then(JSON.parse).catch(() => null);
    const preferences = z.object({ orders: z.boolean().optional(), offers: z.boolean().optional() }).refine(v=>v.orders!==undefined||v.offers!==undefined).safeParse(raw);
    if (!preferences.success) return NextResponse.json({ error: "Choose your email preferences." }, { status: 400 });
    await saveCustomerEmailSettings(customerId, preferences.data);
    return NextResponse.json({ saved: true }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const body = z.object({ id: z.string().uuid().optional(), all: z.boolean().optional() }).safeParse(await readBoundedBody(request,512).then(JSON.parse).catch(() => null));
  if (!body.success || (!body.data.id && body.data.all !== true)) return NextResponse.json({ error: "Choose a notification." }, { status: 400 });
  const marked=await prisma.notification.updateMany({ where: { userId: user.id, readAt: null, kind:{notIn:hiddenKinds}, ...(body.data.all ? {} : { id: body.data.id }) }, data: { readAt: new Date() } });
  const unread=await prisma.notification.count({where:{userId:user.id,readAt:null,kind:{notIn:hiddenKinds}}});
  return NextResponse.json({ saved: true,marked:marked.count,unread },{headers:{"Cache-Control":"private, no-store"}});
}
