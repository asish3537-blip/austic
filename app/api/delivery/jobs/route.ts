import {RIDER_GROSS_CAP_RUPEES} from "@/lib/delivery-fares";
import {riderShareCode} from "@/lib/rider-share-code";
import {kitchenOfferAllows,fleetOfferAllows} from "@/lib/kitchen-delivery-policy";
import {serviceDay} from "@/lib/meal-dispatch-day";
import {linkedOrderParties} from "@/lib/workspace-order-eligibility";
import { approximateDistanceKm, mealLocationAccess, projectMealLocations } from "@/lib/location-privacy";
import {ruleSchema} from "@/lib/extra-pay";
import {canFulfil,fulfilmentFilter,isCashOrder} from "@/lib/cod";
import { ASAP_CARRYING_STATES } from "@/lib/asap-rules";
import {canAcceptReadyDelivery} from "@/lib/delivery-eligibility";
import { lockWallet } from "@/lib/marketplace-rules";
import { expireOverdueOrders } from "@/lib/overdue-orders";
import { randomUUID } from "node:crypto";
import { loadDispatchPolicy } from "@/lib/dispatch-policy";
import { batchRoute, MAX_BATCH_ORDERS, localMealCapacity } from "@/lib/dispatch-rules";
import { assertBatchCapacity, deliveryStop, DispatchError, lockCourier } from "@/lib/delivery-batches";
import { newHandoverNonce } from "@/lib/delivery-handover";
import {reserveDelivery} from "@/lib/advance-delivery";
import { loadEstimatePolicy, orderDistance } from "@/lib/partner-income";
import { estimateShares,batchPay,routePay } from "@/lib/earnings-estimates";
import { courierCovers, courierKitchenBounds, courierPin } from "@/lib/courier-area";
import { scheduleEntityPush } from "@/lib/web-push";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

export const runtime = "nodejs";
const claimSchema = z.object({ expectedPaise:z.number().int().positive().optional(), reserveOrderId:z.string().uuid().optional(), deliveryId: z.string().uuid().optional(), deliveryIds: z.array(z.string().uuid()).min(1).max(MAX_BATCH_ORDERS).optional() }).refine(x => [x.deliveryId,x.deliveryIds,x.reserveOrderId].filter(Boolean).length===1);

async function approvedAgent(userId: string) {
  return prisma.deliveryAgentProfile.findUnique({ where: { userId }, include: { user: { select: { status: true } } } });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "DELIVERY_AGENT" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active delivery account is required." }, { status: 403 });
  try {
    await expireOverdueOrders();
    const agent = await approvedAgent(user.id);
    if (!agent || agent.verificationStatus !== "APPROVED") return NextResponse.json({ error: "Your delivery partner application still needs approval." }, { status: 403 });
    const policy = await loadEstimatePolicy();
    const dispatch = await loadDispatchPolicy();
    const hasAsap = await prisma.asapShipment.count({where:{courierId:agent.id,status:{in:ASAP_CARRYING_STATES}}});
    const parties=await linkedOrderParties(user.id);
    const bounds = hasAsap ? null : courierKitchenBounds(agent);
    const [available, allAssigned, upcoming] = await Promise.all([
      !bounds ? Promise.resolve([]) : prisma.delivery.findMany({
        where: { agentId:null,...(agent.fleetKitchenId?{kitchenOfferAgentId:agent.id,kitchenOfferExpiresAt:{gt:new Date()}}:{OR:[{kitchenOfferAgentId:null},{kitchenOfferExpiresAt:null},{kitchenOfferExpiresAt:{lte:new Date()}},{kitchenOfferAgentId:agent.id}]}), status: "ASSIGNED", order: { ...(agent.fleetKitchenId?{ownFleet:true,kitchenId:agent.fleetKitchenId}:{ownFleet:false}), ...parties.orderFilter, courierDeclines: { none: { agentId: agent.id } }, scheduledFor:serviceDay(),status: "READY_FOR_PICKUP", ...fulfilmentFilter, orderNumber: { not: { startsWith: "TEST-LIFE-" } }, bulkDeliveryRequest: null, kitchen: bounds! } },
        orderBy: [{kitchenOfferExpiresAt:{sort:"desc",nulls:"last"}},{createdAt:"asc"}], take: 100,
        include: { order: { include: { kitchen: true, address: true, payments:{where:{status:"PENDING"},select:{amount:true}}, items: { select: { mealName: true, quantity: true } } } } },
      }),
      prisma.delivery.findMany({
        where: { agentId: agent.id, status: { notIn: ["DELIVERED", "FAILED", "CANCELLED"] } },
        orderBy: { order:{scheduledFor:"asc"} },
        include: { order: { include: { kitchen: true, address: true, payments:{where:{status:"PENDING"},select:{amount:true}}, items: { select: { mealName: true, quantity: true } }, bulkDeliveryRequest: {select:{id:true}} } } },
      }),
      !bounds||agent.fleetKitchenId ? Promise.resolve([]) : prisma.order.findMany({ where: { ownFleet:false,...parties.orderFilter, courierDeclines: { none: { agentId: agent.id } }, bulkDeliveryRequest: null, delivery:null, ...fulfilmentFilter,status: { in: ["CONFIRMED","PREPARING"] }, orderNumber: { not: { startsWith: "TEST-LIFE-" } }, kitchen: bounds!, scheduledFor:serviceDay() }, include: { kitchen: true, address: true, items: { select: { mealName:true,quantity:true } } }, orderBy: { scheduledFor:"asc" },take:100 }),
    ]);
    const planned=allAssigned.filter(d=>d.status==="ASSIGNED" && d.acceptedAt && canFulfil(d.order) && !["CANCELLED","DELIVERED","FAILED"].includes(d.order.status));
    const assigned=allAssigned.filter(d=>d.status!=="ASSIGNED"||!d.acceptedAt);
    const route = batchRoute(assigned.map(d => deliveryStop(d.id, d.order)));
    const zones = await prisma.kitchen.findMany({ where: { verificationStatus: "APPROVED", isAcceptingOrders: true, latitude: { not: null }, longitude: { not: null }, mother: { user: { status: "ACTIVE" } } }, select: { id: true, name: true, locality: true, city: true }, take: 100, orderBy: { name: "asc" } });
    const mapJob = (delivery: typeof available[number], isAssigned: boolean) => ({
      ...((isAssigned && ["ACCEPTED","GOING_TO_PICKUP"].includes(delivery.status))?(()=>{
       const r=ruleSchema.safeParse(delivery.estimationRule).data;
       return r?{extraLimit:Math.floor(Math.max(0,Math.min(r.courierCap,RIDER_GROSS_CAP_RUPEES)-Number(delivery.estimatedPayout))),extraState:r.supplement?.state}:{};
      })():{}),
      preferredOfferUntil:delivery.kitchenOfferAgentId===agent.id&&delivery.kitchenOfferExpiresAt&&delivery.kitchenOfferExpiresAt>new Date()?delivery.kitchenOfferExpiresAt.toISOString():null,
      paymentStatus:delivery.order.paymentStatus,
      cashPaise:delivery.order.paymentStatus==="PENDING"&&isCashOrder(delivery.order.policySnapshot)?delivery.order.payments.reduce((sum,p)=>sum+Number(p.amount.mul(100)),0):0,
      service: delivery.order.orderNumber.startsWith("PP-") ? "Homemade product" : delivery.order.subscriptionId ? "Subscription meal" : "One-time meal",
      estimatedPay:routePay(estimateShares(Number(delivery.order.subtotal), Number(delivery.order.deliveryFee), orderDistance(delivery.order.kitchen, delivery.order.address), policy, delivery.estimatedPayout == null ? null : Number(delivery.estimatedPayout)).courier,!isAssigned&&delivery.order.status==="READY_FOR_PICKUP"&&assigned.some(d=>d.status!=="ASSIGNED"),delivery.estimatedPayout==null?null:Number(delivery.estimatedPayout)),
      routeDistanceKm: approximateDistanceKm(orderDistance(delivery.order.kitchen, delivery.order.address)), alertAt: delivery.updatedAt.toISOString(), isUpcoming: delivery.status==="ASSIGNED"&&(delivery.order.status!=="READY_FOR_PICKUP"||!canFulfil(delivery.order)),
      batchId: delivery.batchId, mealCount: delivery.order.items.reduce((sum, item) => sum + item.quantity, 0),
      deliveryId: delivery.id, orderId: delivery.order.id, orderNumber: delivery.order.orderNumber,
      deliveryStatus: delivery.status, orderStatus: delivery.order.status, trackingReference: delivery.trackingReference,
      ...projectMealLocations(delivery.order.kitchen, delivery.order.address, mealLocationAccess(isAssigned && delivery.agentId === agent.id, delivery.status, delivery.order.status)),
      items: delivery.order.items.map((item) => item.quantity + " × " + item.mealName),
      scheduledFor: delivery.order.scheduledFor.toISOString(),
      pickupPinned: delivery.order.kitchen.latitude !== null && delivery.order.kitchen.longitude !== null,
      dropoffPinned: delivery.order.address.latitude !== null && delivery.order.address.longitude !== null,
      isSharingLocation: Boolean(delivery.locationConsentAt),
    });
    const history=await prisma.courierOfferDecline.findMany({where:{agentId:agent.id},orderBy:{declinedAt:"desc"},take:30,
      select:{orderId:true,declinedAt:true,order:{select:{orderNumber:true,ownFleet:true,kitchenId:true,scheduledFor:true,status:true,kitchen:true,delivery:{select:{agentId:true,acceptedAt:true,status:true,kitchenOfferAgentId:true,kitchenOfferExpiresAt:true}}}}}});
    const eligibleDeclines = history.length && bounds && agent.isAvailable ? await prisma.order.findMany({where:{id:{in:history.map(item=>item.orderId)},...parties.orderFilter,...fulfilmentFilter,scheduledFor:serviceDay(),bulkDeliveryRequest:null,orderNumber:{not:{startsWith:"TEST-LIFE-"}},status:{in:["CONFIRMED","PREPARING","READY_FOR_PICKUP"]}},select:{id:true}}):[];
    const eligibleIds = new Set(eligibleDeclines.map(item=>item.id));
    const declined=history.map(({orderId,declinedAt,order:o})=>({orderId,declinedAt,orderNumber:o.orderNumber,
      available:eligibleIds.has(orderId) && fleetOfferAllows(o,agent) && !o.delivery?.agentId && !o.delivery?.acceptedAt && (!o.delivery||(o.delivery.status==="ASSIGNED"&&kitchenOfferAllows(o.delivery,agent.id))) && courierCovers(agent,o.kitchen)}));
    return NextResponse.json({ riderCode:riderShareCode(agent.id),declined,asOf:new Date().toISOString(), userScope: user.id, policy, dispatch, zones, route: route.filter(stop=>stop.kind!=="PICKUP"||assigned.some(d=>d.id===stop.id&&["ACCEPTED","GOING_TO_PICKUP"].includes(d.status))), capacity: { arrangedBulk: assigned.some(d => Boolean(d.order.bulkDeliveryRequest)), maxOrders: MAX_BATCH_ORDERS, mealCapacity: localMealCapacity(agent.mealCapacity), vehicleCapacity: agent.mealCapacity, activeOrders: assigned.length, activeMeals: assigned.reduce((sum, d) => sum + d.order.items.reduce((n, item) => n + item.quantity, 0), 0) }, area: { online: agent.isAvailable, city: agent.serviceCity || "", radiusKm: agent.serviceRadiusMeters/1000, hasPin: Boolean(courierPin(agent)), pin: null, pickupsOpen: true }, available: available.filter(d=>courierCovers(agent,d.order.kitchen)).slice(0,20).map((delivery) => mapJob(delivery, false)), planned:planned.map(d=>({...mapJob(d,false),deliveryStatus:"PLANNED"})), assigned: assigned.map((delivery) => mapJob(delivery, true)), upcoming: upcoming.filter(o=>courierCovers(agent,o.kitchen)).slice(0,20).map(o=>({ deliveryId:"upcoming:"+o.id,orderId:o.id,orderNumber:o.orderNumber,service:o.orderNumber.startsWith("PP-")?"Homemade product":o.subscriptionId?"Subscription meal":"One-time meal",deliveryStatus:"UPCOMING",orderStatus:o.status,trackingReference:null,pickup:o.kitchen.name+" · "+o.kitchen.locality,dropoff:o.address.locality+", "+o.address.city,items:o.items.map(i=>i.quantity+" × "+i.mealName),scheduledFor:o.scheduledFor.toISOString(),pickupPinned:o.kitchen.latitude!==null,dropoffPinned:o.address.latitude!==null,isSharingLocation:false,pickupNavigation:null,dropoffNavigation:null,estimatedPay:routePay(estimateShares(Number(o.subtotal),Number(o.deliveryFee),orderDistance(o.kitchen,o.address),policy).courier,false),routeDistanceKm:approximateDistanceKm(orderDistance(o.kitchen,o.address)),alertAt:o.orderedAt.toISOString(),isUpcoming:true})) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Paustik delivery jobs could not load.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "DELIVERY_AGENT" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active delivery account is required." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Choose a delivery job." }, { status: 400 }); }
  const parsed = claimSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid delivery job." }, { status: 400 });
  try {
    const agent = await approvedAgent(user.id);
    if (!agent || agent.verificationStatus !== "APPROVED") return NextResponse.json({ error: "Your delivery partner application still needs approval." }, { status: 403 });
    const ids = [...new Set(parsed.data.deliveryIds ?? [parsed.data.deliveryId!])].sort();
    const policy = await loadEstimatePolicy();
    const dispatch = await loadDispatchPolicy();
    if(parsed.data.reserveOrderId){
      await reserveDelivery(parsed.data.reserveOrderId,agent.id,user.id,dispatch);
      scheduleEntityPush([parsed.data.reserveOrderId]);
      return NextResponse.json({accepted:true,planned:true});
    }
    const acceptedOrderIds = await prisma.$transaction(async tx => {
      const customers = await tx.delivery.findMany({ where: { id: { in: ids } }, select: { order: { select: { customerId: true } } } });
      for (const customerId of [...new Set(customers.map(d=>d.order.customerId))].sort()) await lockWallet(tx, customerId);
      await lockCourier(tx, agent.id);
      const candidates = await tx.delivery.findMany({ where: { id: { in: ids } }, include: { order: { include: { kitchen: true, address: true, items: true, bulkDeliveryRequest: true } } } });
      const parties=await linkedOrderParties(user.id,tx);
      if(candidates.some(d=>parties.customers.includes(d.order.customerId)||parties.mothers.includes(d.order.motherId)))throw new DispatchError("You cannot deliver orders involving your own account or kitchen.");
      if (candidates.length !== ids.length) throw new DispatchError("One of these delivery requests is unavailable.");
      if (candidates.every(d => d.agentId === agent.id && ["ACCEPTED", "GOING_TO_PICKUP"].includes(d.status))) return candidates.map(d => d.orderId);
      if(await tx.courierOfferDecline.count({where:{agentId:agent.id,orderId:{in:candidates.map(d=>d.orderId)}}}))throw new DispatchError("You declined this offer. It remains available to other couriers.");
      if (candidates.some(d => !fleetOfferAllows({...d.order,delivery:d},agent) || !kitchenOfferAllows(d,agent.id) || d.order.scheduledFor<serviceDay().gte || d.order.scheduledFor>=serviceDay().lt || !canFulfil(d.order) || !canAcceptReadyDelivery({agentId:d.agentId,status:d.status,orderStatus:d.order.status,bulk:Boolean(d.order.bulkDeliveryRequest),orderNumber:d.order.orderNumber,inArea:courierCovers(agent,d.order.kitchen)},agent.id))) throw new DispatchError("One job changed or needs a separately arranged bulk delivery. Refresh your offers.");
      const active = await assertBatchCapacity(tx, agent.id, candidates, agent.mealCapacity, dispatch);
      const payById=batchPay(candidates.map(d=>({id:d.id,solo:estimateShares(Number(d.order.subtotal),Number(d.order.deliveryFee),orderDistance(d.order.kitchen,d.order.address),policy).courier,locked:d.estimatedPayout==null?null:Number(d.estimatedPayout)})),active.length);
      const quoted=[...payById.values()].reduce((sum,n)=>sum+Math.round(n*100),0);
      if(parsed.data.expectedPaise!==quoted)throw new DispatchError("Your route or earnings changed. Refresh and review the amount before accepting.");
      const batchId = active[0]?.batchId ?? randomUUID();
      await tx.delivery.updateMany({ where: { id: { in: active.map(d => d.id) } }, data: { batchId } });
      for (const candidate of candidates) {
        const km = orderDistance(candidate.order.kitchen, candidate.order.address);
        const pay = payById.get(candidate.id)!;
        const claimed = await tx.delivery.updateMany({ where: { id: candidate.id, OR:[{agentId:null},{agentId:agent.id}],AND:[{OR:[{kitchenOfferAgentId:null},{kitchenOfferExpiresAt:null},{kitchenOfferExpiresAt:{lte:new Date()}},{kitchenOfferAgentId:agent.id}]}], status: "ASSIGNED", order: { status: "READY_FOR_PICKUP", ...fulfilmentFilter,...(agent.fleetKitchenId?{ownFleet:true,kitchenId:agent.fleetKitchenId}:{ownFleet:false}) }, ...(agent.fleetKitchenId?{kitchenOfferAgentId:agent.id,kitchenOfferExpiresAt:{gt:new Date()}}:{}) }, data: { kitchenOfferAgentId:null,kitchenOfferExpiresAt:null,batchId, handoverNonce: newHandoverNonce(), estimatedPayout: pay, estimatedDistanceKm: km, estimationRule: { ...policy, courierCap:Math.min(policy.courierCap,RIDER_GROSS_CAP_RUPEES), method: "ROUTE_MIN19_EXTRA10",
          additionalStop:candidate.estimatedPayout==null && pay===10 && (active.length>0||candidates.length>1),
          soloPaise:Math.round(routePay(estimateShares(Number(candidate.order.subtotal),Number(candidate.order.deliveryFee),km,policy).courier,false)*100) }, agentId: agent.id, status: "ACCEPTED", acceptedAt: new Date(), assignedAt: new Date() } });
        if (claimed.count !== 1) throw new DispatchError("Another courier accepted one of these orders. No part of this batch was assigned.");
        await tx.order.update({ where: { id: candidate.orderId }, data: { status: "DELIVERY_ASSIGNED" } });
        await tx.orderEvent.create({ data: { orderId: candidate.orderId, actorUserId: user.id, status: "DELIVERY_ASSIGNED", detail: "Courier accepted this order in a local collection batch." } });
        await tx.notification.createMany({ data: [
          { userId: candidate.order.customerId, emailPending:false, title: "Courier assigned", body: "Your courier is collecting your order " + candidate.order.orderNumber + ". Track each step in Orders.", kind: "DELIVERY", entityId: candidate.orderId },
          { userId: user.id, title: "Delivery accepted", body: "Agreed delivery time: "+candidate.order.scheduledFor.toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"})+" IST. Open your route for pickup details.", kind: "DELIVERY", entityId: candidate.orderId },
        ] });
      }
      return candidates.map(d => d.orderId);
    });
    scheduleEntityPush(acceptedOrderIds);
    return NextResponse.json({ accepted: true, orderIds: acceptedOrderIds });
  } catch (error) {
    if (error instanceof DispatchError) return NextResponse.json({ error: error.message }, { status: 409 });
    if (error instanceof Error && error.message === "JOB_ALREADY_CLAIMED") return NextResponse.json({ error: "Another courier accepted this delivery first." }, { status: 409 });
    console.error("Paustik delivery claim failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}
