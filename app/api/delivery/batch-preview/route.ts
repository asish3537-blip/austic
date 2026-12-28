import {kitchenOfferAllows,fleetOfferAllows} from "@/lib/kitchen-delivery-policy";
import {serviceDay} from "@/lib/meal-dispatch-day";
import {canFulfil} from "@/lib/cod";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { loadDispatchPolicy } from "@/lib/dispatch-policy";
import { loadEstimatePolicy, orderDistance } from "@/lib/partner-income";
import { estimateShares,batchPay } from "@/lib/earnings-estimates";
import { courierCovers } from "@/lib/courier-offers";
import { batchRoute, MAX_BATCH_ORDERS } from "@/lib/dispatch-rules";
import { assertBatchCapacity, deliveryStop, DispatchError, lockCourier } from "@/lib/delivery-batches";

export async function POST(request: Request) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const user = await getCurrentUser();
  if (!user || user.role !== "DELIVERY_AGENT" || user.status !== "ACTIVE") return NextResponse.json({ error: "Courier access required." }, { status: 403 });
  const parsed = z.object({ deliveryIds: z.array(z.string().uuid()).min(1).max(MAX_BATCH_ORDERS) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose up to five deliveries." }, { status: 400 });
  try {
    const agent = await prisma.deliveryAgentProfile.findUnique({ where: { userId: user.id } });
    if (!agent || agent.verificationStatus !== "APPROVED") return NextResponse.json({ error: "Courier approval required." }, { status: 403 });
    const [policy, estimates] = await Promise.all([loadDispatchPolicy(), loadEstimatePolicy()]);
    const result = await prisma.$transaction(async tx => {
      await lockCourier(tx, agent.id);
      const candidates = await tx.delivery.findMany({ where: { id: { in: parsed.data.deliveryIds } }, include: { order: { include: { kitchen: true, address: true, items: true, bulkDeliveryRequest: true } } } });
      if (candidates.length !== new Set(parsed.data.deliveryIds).size || candidates.some(delivery => (delivery.agentId&&delivery.agentId!==agent.id)||!fleetOfferAllows({...delivery.order,delivery},agent)||!kitchenOfferAllows(delivery,agent.id) || delivery.status !== "ASSIGNED" || (delivery.order.scheduledFor<serviceDay().gte||delivery.order.scheduledFor>=serviceDay().lt)||delivery.order.status !== "READY_FOR_PICKUP" || !canFulfil(delivery.order) || delivery.order.bulkDeliveryRequest || !courierCovers(agent, delivery.order.kitchen))) throw new DispatchError("One job is unavailable or needs an arranged bulk vehicle.");
      if(await tx.courierOfferDecline.count({where:{agentId:agent.id,orderId:{in:candidates.map(d=>d.orderId)}}}))throw new DispatchError("You declined one of these offers. Refresh your jobs.");
      const active = await assertBatchCapacity(tx, agent.id, candidates, agent.mealCapacity, policy);
      const all = [...active, ...candidates];
      const pay=batchPay(candidates.map(d=>({id:d.id,solo:estimateShares(Number(d.order.subtotal),Number(d.order.deliveryFee),orderDistance(d.order.kitchen,d.order.address),estimates).courier,locked:d.estimatedPayout==null?null:Number(d.estimatedPayout)})),active.length);
      return { deliveryIds: parsed.data.deliveryIds, meals: all.reduce((sum, delivery) => sum + delivery.order.items.reduce((n, item) => n + item.quantity, 0), 0), estimate: [...pay.values()].reduce((sum,n)=>sum+n,0), route: batchRoute(all.map(delivery => deliveryStop(delivery.id, delivery.order))).map(stop => { const delivery = all.find(delivery => delivery.id === stop.id)!; return { kind: stop.kind, orderNumber: delivery.order.orderNumber, area: stop.kind === "PICKUP" ? delivery.order.kitchen.name + " · " + delivery.order.kitchen.locality : delivery.order.address.locality }; }) };
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof DispatchError) return NextResponse.json({ error: error.message }, { status: 409 });
    return serviceUnavailable();
  }
}
