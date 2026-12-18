import {coinAccount} from "@/lib/coin-account";
import {asapCredit,reserveAsap,settleAsap} from "@/lib/asap-credit";
import {checkoutFunds} from "@/lib/pilot-wallet";
import {lockWallet} from "@/lib/marketplace-rules";
import {validateCoupon,CheckoutError} from "@/lib/checkout-pricing";
import {availableCheckoutOffers} from "@/lib/checkout-offers";
import {asapDiscount} from "@/lib/asap-coupon";
import {businessFee,businessSlot,businessConflict} from "@/lib/asap-business";
const closedMessage="Business pickups run 2–5 pm and 8:30–10 pm IST.";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { AsapShipment, Prisma } from "@/app/generated/prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { lockCourier } from "@/lib/delivery-batches";
import { courierCovers } from "@/lib/courier-area";
import { deliveryHandoverCode, matchesHandoverCode, newHandoverNonce } from "@/lib/delivery-handover";
import { ACTIVE_DELIVERY_STATES } from "@/lib/dispatch-rules";
import { googleDirectionsUrl, googlePinFromUrl, validMapPoint } from "@/lib/google-maps";
import { distanceMeters } from "@/lib/marketplace-rules";
import { indiaSchoolDate } from "@/lib/scoofoo-rules";
import { scheduleEntityPush } from "@/lib/web-push";
import {
  ASAP_CARRYING_STATES, ASAP_INITIAL_RUPEES, ASAP_MAX_RUPEES,
  ASAP_OFFER_MS, asapDistanceAllowed, asapParcelFits, validTiffinWeight, asapVehicleAllowed
} from "@/lib/asap-rules";

import {normalizeKitchenImage} from "@/lib/kitchen-branding";
import {photoKey} from "@/lib/asap-evidence";

function checkedPhoto(value?:string) {
  if(!value)throw new AsapError("Add a delivery photo.",400);
  try {return normalizeKitchenImage(value,{maxLength:280000,maxDimension:640,maxChunk:210000});}
  catch {throw new AsapError("Choose a valid JPG, PNG or WebP with the photo picker.",400);}
}

const create = z.object({
  action: z.literal("create"),coupon:z.string().trim().toUpperCase().max(40).optional(),discountPaise:z.number().int().nonnegative().default(0), feePaise:z.number().int().optional(), business:z.boolean().optional(),
  photo: z.string().max(280000),
  pickupAddressId: z.uuid(),
  dropoff: z.string().trim().max(240),
  dropoffArea: z.string().trim().min(3).max(100),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  mapLink: z.string().trim().max(2048).optional(),
  category: z.enum(["FOOD", "SMALL_ITEM"]),
  description: z.string().trim().min(3).max(140),
  sizeCm: z.tuple([z.number().int(), z.number().int(), z.number().int()]).optional(),
  grams: z.number().int(),
  packed: z.literal(true),
  cashAtPickup: z.literal(true).optional(),
  cashAtDropoff: z.literal(true).optional()
});
const change = z.object({ feePaise:z.number().int().optional(),
  action: z.enum(["accept", "decline", "pickup", "deliver", "cancel", "reoffer"]),
  id: z.uuid(), version: z.number().int().positive(),
  photo: z.string().max(280000).optional(),
  extra: z.number().int().min(0).max(250).optional(),
  cashReceived: z.literal(true).optional(),
  otp: z.string().regex(/^\d{6}$/).optional()
});
class AsapError extends Error {
  constructor(message: string, public status = 409) { super(message); }
}
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: {"Cache-Control": "private, no-store"} });
const senderRole = (role: string) => role === "CUSTOMER" || role === "MOTHER";
async function resolveDropoff(input: z.infer<typeof create>) {
  if (input.latitude !== undefined && input.longitude !== undefined) {
    return {latitude:input.latitude, longitude:input.longitude};
  }
  if (input.mapLink) {
    let pin = googlePinFromUrl(input.mapLink);
    if (!pin && /^https:\/\/maps\.app\.goo\.gl\/[A-Za-z0-9]+(?:\?[^#]*)?$/.test(input.mapLink)) {
      const shortLink = new URL(input.mapLink);
      shortLink.search = "";
      const response = await fetch(shortLink, {redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(5000)})
        .catch(() => null);
      pin = googlePinFromUrl(response?.headers.get("location") ?? "");
    }
    if (pin) return pin;
    throw new AsapError("Open the dropped pin in Google Maps and copy the full browser URL, or choose Use current location.", 400);
  }
  if (input.dropoff.length < 8) throw new AsapError("Enter a complete drop-off address, share current location, or add a Google Maps pin.", 400);
  const key = process.env.GOOGLE_MAPS_GEOCODING_API_KEY;
  if (!key) throw new AsapError("Add a Google Maps pin link or use current location at the drop-off to check delivery distance.", 400);
  const parameters = new URLSearchParams({address:[input.dropoff,input.dropoffArea].join(", "),components:"country:IN",key});
  try {
    const response = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${parameters}`, {
      cache:"no-store", signal:AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error("Geocoding unavailable");
    const result = await response.json() as {
      status?: string;
      results?: {partial_match?: boolean; geometry?: {location_type?: string; location?: {lat:number;lng:number}}}[];
    };
    if (result.status !== "OK" && result.status !== "ZERO_RESULTS") throw new Error("Geocoding unavailable");
    const matches = (result.results ?? []).filter(entry => !entry.partial_match && ["ROOFTOP","RANGE_INTERPOLATED"].includes(entry.geometry?.location_type ?? ""));
    const location = matches.length === 1 ? matches[0].geometry?.location : undefined;
    if (location) {
      const point = {latitude:location.lat,longitude:location.lng};
      if (validMapPoint(point)) return point;
    }
  } catch {
    throw new AsapError("Address lookup is temporarily unavailable. Add a Google Maps pin link or use current location.", 503);
  }
  throw new AsapError("We couldn’t identify one precise drop-off. Add a house number and PIN code, use a Google Maps pin link, or share current location.", 400);
}

const handoverId = (id: string, action: string) => `asap:${id}:${action}`;
const approvedAgent = (userId: string) => prisma.deliveryAgentProfile.findFirst({
  where: {userId, verificationStatus: "APPROVED", user: {status: "ACTIVE"}}
});
const pickupPin = (shipment: AsapShipment) =>
  ({city: "", latitude: shipment.pickupLatitude, longitude: shipment.pickupLongitude});

async function courierBusy(db: Prisma.TransactionClient, agentId: string) {
  const [meal, school, local] = await Promise.all([
    db.delivery.findFirst({where: {agentId, status: {in: [...ACTIVE_DELIVERY_STATES]}}, select:{id:true}}),
    db.scoofooBooking.findFirst({where: {courierId: agentId, serviceDate: {lte: indiaSchoolDate()},
      status: {in: ["CONFIRMED", "READY", "PICKED_UP", "AT_SCHOOL", "EXCEPTION"]}}, select:{id:true}}),
    db.asapShipment.findFirst({where: {courierId: agentId, status: {in: ASAP_CARRYING_STATES}}, select:{id:true}})
  ]);
  return Boolean(meal || school || local);
}

function project(row: AsapShipment, access: "owner" | "offer" | "courier" | "admin") {
  const open = row.status === "OFFERED" && row.offerEndsAt.getTime() > Date.now();
  const privateRoute = access !== "offer" && !(access === "courier" && row.status==="DELIVERED");
  return {
    businessFeePaise:row.businessFeePaise,...(access==="admin"&&row.businessFeePaise?{businessAccount:row.senderId}:{}),
    id: row.id, version: row.version, status: row.status === "OFFERED" && !open ? "UNCLAIMED" : row.status,
    offerEndsAt: row.offerEndsAt, category: row.category, sizeCm: row.sizeCm, grams: row.grams,
    discountPaise:row.discountPaise,distanceMeters: row.distanceMeters, payoutRupees: row.payoutRupees,
    cashAtDropoff: row.cashAtDropoff, cashReceivedAt: row.cashReceivedAt,
    pickup: privateRoute ? row.pickup : row.pickupArea,
    dropoff: privateRoute ? row.dropoff : row.dropoffArea,
    ...(privateRoute && {description: row.description}),
    ...(access === "courier" && row.status!=="DELIVERED" && {
      pickupNavigation: googleDirectionsUrl({latitude:Number(row.pickupLatitude),longitude:Number(row.pickupLongitude)}),
      dropoffNavigation: googleDirectionsUrl({latitude:Number(row.dropoffLatitude),longitude:Number(row.dropoffLongitude)})
    }),
    ...(access === "owner" && {photoKey:photoKey(row)}),
    ...(access === "owner" && row.status === "ACCEPTED" && {
      pickupCode: deliveryHandoverCode(handoverId(row.id, "pickup"), row.handoverNonce)
    }),
    ...(access === "owner" && row.status === "PICKED_UP" && {
      deliveryCode: deliveryHandoverCode(handoverId(row.id, "deliver"), row.handoverNonce)
    })
  };
}

async function notifyOffer(tx: Prisma.TransactionClient, shipment: AsapShipment) {
  const slot=businessSlot();
  if(shipment.businessFeePaise && !slot)return;
  const agents = await tx.deliveryAgentProfile.findMany({
    where: {...(shipment.businessFeePaise && slot?{[slot]:true}:{}),verificationStatus: "APPROVED", isAvailable: true, user: {status: "ACTIVE"},
      vehicleType: {in:["Motorcycle", "Scooter", "Bike", "Motorbike"], mode: "insensitive"},
      serviceLatitude: {not:null}, serviceLongitude:{not:null},
      asapShipments:{none:{status:{in:ASAP_CARRYING_STATES}}},
      deliveries:{none:{OR:[{status:{in:[...ACTIVE_DELIVERY_STATES]}},...(shipment.businessFeePaise?[businessConflict()]:[])]}}},
    take: 100
  });
  const nearby=agents.filter(agent => !shipment.declinedBy.includes(agent.id)&&courierCovers(agent, pickupPin(shipment)));
  const occupied=shipment.businessFeePaise?await tx.scoofooBooking.findMany({where:{courierId:{in:nearby.map(a=>a.id)},serviceDate:{lte:indiaSchoolDate()},status:{in:["CONFIRMED","READY","PICKED_UP","AT_SCHOOL","EXCEPTION"]}},select:{courierId:true}}):[];
  const recipients=nearby.filter(a=>!occupied.some(o=>o.courierId===a.id));
  if (!recipients.length) return;
  await tx.notification.createMany({data: recipients.map(agent => ({
    userId: agent.userId, kind: "DELIVERY", entityId: shipment.id, title: "ASAP delivery offer",
    body: "A nearby request is available. Open ASAP Delivery to review the offer."
  }))});
}

export async function GET(request:Request) {
  const user = await getCurrentUser();
  if (!user || user.status !== "ACTIVE") return reply({error:"Sign in with an active Paustik account."}, 401);
  try {
    if (senderRole(user.role)) {
      const [rows, addresses] = await Promise.all([
        prisma.asapShipment.findMany({where:{senderId:user.id}, orderBy:{createdAt:"desc"}, take:30}),
        prisma.address.findMany({where:{userId:user.id, latitude:{not:null}, longitude:{not:null}},
          select:{id:true, label:true, locality:true, city:true}, orderBy:{isDefault:"desc"}})
      ]);
      const offers=new URL(request.url).searchParams.has("checkout")?(await availableCheckoutOffers(prisma,user.id,0,ASAP_INITIAL_RUPEES,true)).flatMap(c=>{
        const discountPaise=asapDiscount(c.kind,c.firstOrderOnly,c.saving);
        return [{code:c.code,discountPaise:c.eligible?discountPaise:0}];
      }):[];
      if(user.role==="CUSTOMER"&&new URL(request.url).searchParams.has("checkout")){
        const [coins,funds]=await prisma.$transaction(async tx=>Promise.all([coinAccount(tx,user.id),checkoutFunds(tx,user.id)]));
        offers.push({code:"PAUSTIK:COINS",discountPaise:asapCredit(coins.total)},{code:"PAUSTIK:WALLET",discountPaise:asapCredit(Math.round(funds.available*100))});
      }
      return reply({shipments:rows.map(row => project(row, "owner")), addresses,offers});
    }
    if (user.role === "ADMIN") {
      const rows = await prisma.asapShipment.findMany({orderBy:{createdAt:"desc"}, take:50});
      return reply({shipments:rows.map(row => project(row,"admin"))});
    }
    if (user.role !== "DELIVERY_AGENT") return reply({error:"Account cannot access dispatch."},403);
    const agent = await approvedAgent(user.id);
    if (!agent) return reply({available:[], assigned:[]});
    const assigned = await prisma.asapShipment.findMany({
      where:{courierId:agent.id, status:{in:[...ASAP_CARRYING_STATES,"DELIVERED"]}}, orderBy:{updatedAt:"desc"}, take:10
    });
    const slot=businessSlot();
    const allowBusiness=slot&&agent[slot]&&!await prisma.delivery.findFirst({where:{agentId:agent.id,...businessConflict()},select:{id:true}});
    const available = agent.isAvailable && asapVehicleAllowed(agent.vehicleType) && !await courierBusy(prisma, agent.id)
      ? await prisma.asapShipment.findMany({
          where:{...(allowBusiness?{}:{businessFeePaise:0}),status:"OFFERED", offerEndsAt:{gt:new Date()}, senderId:{not:user.id},
            NOT:{declinedBy:{has:agent.id}}},
          orderBy:{offerEndsAt:"asc"}, take:150
        }) : [];
    return reply({
      businessAfternoon:agent.businessAfternoon,businessEvening:agent.businessEvening,
      assigned: assigned.map(row => project(row,"courier")),
      available:available.filter(row => courierCovers(agent,pickupPin(row))).map(row => project(row,"offer"))
    });
  } catch (error) {
    console.error("ASAP dispatch read failed", error instanceof Error ? error.name : "Unknown error");
    return serviceUnavailable();
  }
}

export async function POST(request: Request) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const user = await getCurrentUser();
  if (!user || user.status !== "ACTIVE") return reply({error:"Sign in with an active Paustik account."}, 401);
  const parsed = z.discriminatedUnion("action", [create, change,z.object({action:z.literal("availability"),slot:z.enum(["businessAfternoon","businessEvening"]),enabled:z.boolean()})]).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({error:"Check the request details and try again."},400);
  const input = parsed.data;
  try {
    if(input.action==="availability"){
      if(user.role!=="DELIVERY_AGENT") return reply({error:"Rider account required."},403);
      const agent=await approvedAgent(user.id);
      if(!agent)return reply({error:"Approval required."},403);
      await prisma.$transaction(async tx=>{
        await lockCourier(tx,agent.id);
        await tx.deliveryAgentProfile.update({where:{id:agent.id,userId:user.id,verificationStatus:"APPROVED"},data:{[input.slot]:input.enabled}});
      });
      return reply({changed:true});
    }
    if (input.action === "create") {
      if (!senderRole(user.role)) throw new AsapError("Use a Paustik customer or kitchen account.",403);
      if(input.business && input.feePaise!==businessFee(ASAP_INITIAL_RUPEES))throw new AsapError("Refresh to review the service fee.");
      if(input.business && !businessSlot())throw new AsapError(closedMessage,400);
      if (input.category !== "FOOD" && !input.business) throw new AsapError("New ASAP bookings are for sealed food tiffins only.",400);
      if (Boolean(input.cashAtPickup) === Boolean(input.cashAtDropoff)) {
        throw new AsapError("Choose and confirm when the rider will receive cash.", 400);
      }
      if (!validTiffinWeight(input.grams)) throw new AsapError("Enter a weight from 0.001 to 5 kg.",400);
      if ((input.sizeCm && !asapParcelFits(input.sizeCm,input.grams))) {
        throw new AsapError("This package exceeds the scooter limit of 30 × 25 × 20 cm or 5 kg. Use a larger vehicle service.",400);
      }
      const reference=checkedPhoto(input.photo);
      const dropoffPin = await resolveDropoff(input);
      const result = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"asap-sender:" + user.id},0))`;
        const existing = await tx.asapShipment.findFirst({where:{senderId:user.id, status:{in:["OFFERED",...ASAP_CARRYING_STATES]}}});
        if (existing) throw new AsapError("Complete, re-offer or cancel your existing ASAP request first.");
        const address = await tx.address.findFirst({where:{id:input.pickupAddressId,userId:user.id}});
        if (address?.latitude == null || address.longitude == null) throw new AsapError("Choose a saved pickup address with a map pin.",400);
        const start = {latitude:Number(address.latitude),longitude:Number(address.longitude)};
        const meters = distanceMeters(start,dropoffPin);
        if (!asapDistanceAllowed(meters)) throw new AsapError("Choose a different drop-off within 15 km straight-line distance.",400);
        const kind=input.coupon==="PAUSTIK:WALLET"?"wallet":input.coupon==="PAUSTIK:COINS"?"coins":null;
        if(kind&&user.role!=="CUSTOMER")throw new AsapError("Customer account required.",403);
        if(kind)await lockWallet(tx,user.id);
        const credit=kind==="wallet"?asapCredit(Math.round((await checkoutFunds(tx,user.id)).available*100)):kind==="coins"?asapCredit((await coinAccount(tx,user.id)).total):0;
        const coupon=kind?null:await validateCoupon(tx,user.id,input.coupon??"",0,ASAP_INITIAL_RUPEES);
        const discountPaise=coupon?asapDiscount(coupon.coupon.kind,coupon.coupon.firstOrderOnly,coupon.discount):credit;
        if((input.coupon&&!discountPaise)||discountPaise!==input.discountPaise)throw new AsapError("Review the updated delivery discount.");
        const redemption=coupon?await tx.couponRedemption.create({data:{couponId:coupon.coupon.id,customerId:user.id,orderIds:[],amount:discountPaise/100}}):null;
        const row = await tx.asapShipment.create({data:{discountPaise,redemptionId:redemption?.id,
          id:randomUUID(), senderId:user.id, evidence:{create:{reference}},
          pickup:[address.addressLine1,address.addressLine2,address.locality,address.city,address.pinCode].filter(Boolean).join(", "),
          pickupArea:[address.locality,address.city].join(", "), dropoff:[input.dropoff,input.dropoffArea].filter(Boolean).join(", "), dropoffArea:input.dropoffArea,
          pickupLatitude:start.latitude,pickupLongitude:start.longitude,
          dropoffLatitude:dropoffPin.latitude,dropoffLongitude:dropoffPin.longitude,
          category:input.category,description:input.description,sizeCm:input.sizeCm??[],grams:input.grams,
          distanceMeters:Math.round(meters),payoutRupees:ASAP_INITIAL_RUPEES,businessFeePaise:input.business?businessFee(ASAP_INITIAL_RUPEES):0,
          cashAtDropoff:input.cashAtDropoff === true,
          offerEndsAt:new Date(Date.now()+ASAP_OFFER_MS), handoverNonce:newHandoverNonce()
        }});
        if(kind)await reserveAsap(tx,user.id,row.id,kind,discountPaise);
        await notifyOffer(tx,row);
        return row;
      });
      scheduleEntityPush([result.id]);
      return reply({id:result.id},201);
    }
    const agent = user.role === "DELIVERY_AGENT" ? await approvedAgent(user.id) : null;
    const result = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"asap:" + input.id},0))`;
      const row = await tx.asapShipment.findUnique({where:{id:input.id}});
      if (!row) throw new AsapError("Request is unavailable.",404);
      const action = input.action;
      if (action === "reoffer" || action === "cancel") {
        if (row.senderId !== user.id && !(action === "cancel" && user.role === "ADMIN")) throw new AsapError("Request is unavailable.",404);
        if (row.version !== input.version) throw new AsapError("This offer changed. Refresh first.");
        if (action === "cancel") {
          if (!["OFFERED","ACCEPTED"].includes(row.status)) throw new AsapError("Cancel is only available before pickup.");
          if (row.courierId) await lockCourier(tx,row.courierId);
          if(row.discountPaise&&!row.redemptionId)await lockWallet(tx,row.senderId);
          await tx.asapShipment.update({where:{id:row.id},data:{status:"CANCELLED",redemptionId:null}});
          if(row.redemptionId)await tx.couponRedemption.delete({where:{id:row.redemptionId,customerId:row.senderId}});
          return {changed:true};
        }
        if (row.status !== "OFFERED" || row.offerEndsAt.getTime() > Date.now()) throw new AsapError("Wait for the current offer to expire.");
        if(row.businessFeePaise && !businessSlot())throw new AsapError(closedMessage);
        const payoutRupees = row.payoutRupees + (input.extra ?? 0);
        if (payoutRupees > ASAP_MAX_RUPEES) throw new AsapError("The pilot payout cannot exceed ₹299.");
        if(row.businessFeePaise && input.feePaise!==businessFee(payoutRupees))throw new AsapError("Refresh to review the service fee.");
        const renewed = await tx.asapShipment.update({where:{id:row.id},data:{
          payoutRupees, businessFeePaise:row.businessFeePaise?businessFee(payoutRupees):0, version:{increment:1}, declinedBy:[], offerEndsAt:new Date(Date.now()+ASAP_OFFER_MS)
        }});
        await notifyOffer(tx,renewed);
        return {changed:true, notify:row.id};
      }
      if (!agent) throw new AsapError("Approved Paustik courier access required.",403);
      await lockCourier(tx,agent.id);
      if (row.version !== input.version) throw new AsapError("This offer changed. Refresh first.");
      if (action === "accept" || action === "decline") {
        const currentAgent = await tx.deliveryAgentProfile.findFirst({
          where:{id:agent.id, verificationStatus:"APPROVED", user:{status:"ACTIVE"}}
        });
        if (!currentAgent || !asapVehicleAllowed(currentAgent.vehicleType) ||
            !courierCovers(currentAgent,pickupPin(row))) throw new AsapError("Go online with an eligible vehicle and coverage to respond.",403);
        if (row.status !== "OFFERED" || row.offerEndsAt.getTime() <= Date.now() ||
            row.declinedBy.includes(agent.id)) throw new AsapError("This offer is no longer available.");
        if (action === "decline") {
          await tx.asapShipment.update({where:{id:row.id},data:{declinedBy:{push:agent.id}}});
          return {changed:true};
        }
        const slot=businessSlot();
        if(row.businessFeePaise && (!slot || !currentAgent[slot] || !currentAgent.isAvailable || await tx.delivery.findFirst({where:{agentId:agent.id,...businessConflict()},select:{id:true}})))throw new AsapError("This job is outside your availability or overlaps a scheduled delivery.");
        if (await courierBusy(tx,agent.id)) throw new AsapError("Finish your active route before accepting an ASAP delivery.");
        const claim=await tx.asapShipment.updateMany({where:{id:row.id,status:"OFFERED",courierId:null,version:input.version,offerEndsAt:{gt:new Date()}},data:{status:"ACCEPTED",courierId:agent.id}});
        if(claim.count!==1)throw new AsapError("This offer is no longer available.");
        return {changed:true};
      }
      if (row.courierId !== agent.id) throw new AsapError("Request is unavailable.",404);
      const expected = action === "pickup" ? "ACCEPTED" : "PICKED_UP";
      if (row.status !== expected) throw new AsapError("Complete the current delivery step first.");
      const recordCashReceipt = action === "deliver" && row.cashAtDropoff && row.payoutRupees*100>row.discountPaise;
      if (recordCashReceipt && !input.cashReceived) {
        throw new AsapError("Confirm cash received before completing this delivery.", 400);
      }
      if (row.lockedUntil && row.lockedUntil.getTime() > Date.now()) {
        return {error:"Too many incorrect codes. Try again in 15 minutes.",status:429};
      }
      if (!matchesHandoverCode(handoverId(row.id,action),row.handoverNonce,input.otp ?? "")) {
        const failedAttempts = row.lockedUntil ? 1 : row.failedAttempts + 1;
        await tx.asapShipment.update({where:{id:row.id},data:{failedAttempts,lockedUntil:failedAttempts >= 5 ? new Date(Date.now()+900_000) : null}});
        return {error:"Incorrect handover code.",status:failedAttempts >= 5 ? 429 : 400};
      }
      if(action==="deliver"){
        const delivered=checkedPhoto(input.photo);
        const prior=await tx.asapEvidence.findUnique({where:{shipmentId:row.id}, select:{reference:true}});
        if(prior?.reference===delivered)throw new AsapError("Take a new delivery photo.",400);
        // Older shipments may have been created before reference photos were required.
        await tx.asapEvidence.upsert({where:{shipmentId:row.id},create:{shipmentId:row.id,delivered},update:{delivered}});
      }
      await tx.asapShipment.update({where:{id:row.id},data:{
        status:action === "pickup" ? "PICKED_UP" : "DELIVERED",failedAttempts:0,lockedUntil:null,
        ...(recordCashReceipt && {cashReceivedAt:new Date()})
      }});
      if(action==="deliver"&&row.discountPaise&&!row.redemptionId){
        await lockWallet(tx,row.senderId);
        await settleAsap(tx,row);
      }
      if (action === "deliver") await tx.deliveryAgentProfile.update({where:{id:agent.id},data:{completedDeliveries:{increment:1}}});
      return {changed:true};
    });
    if (result.error) return reply({error:result.error},result.status);
    if (result.notify) scheduleEntityPush([result.notify]);
    return reply({changed:true});
  } catch (error) {
    if(error instanceof CheckoutError)return reply({error:error.message},409);
    if (error instanceof AsapError) return reply({error:error.message},error.status);
    console.error("ASAP dispatch update failed", error instanceof Error ? error.name : "Unknown error");
    return serviceUnavailable();
  }
}
