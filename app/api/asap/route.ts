import {linkedOrderParties} from "@/lib/workspace-order-eligibility";
import { asapLocationAccess, approximateDistanceKm } from "@/lib/location-privacy";
import {after} from "next/server";
import {verifyFoodPhoto} from "@/lib/food-photo-verification";
import {ASAP_INTERNAL_FEE_PAISE,externalDeliveryProviders} from "@/lib/asap-pricing";
import {notifyOffer} from "@/lib/asap-notify";
import {refundAsapServiceFee} from "@/lib/asap-service-payment";
import {asapCredit,reserveAsap,settleAsap} from "@/lib/asap-credit";
import {checkoutFunds} from "@/lib/pilot-wallet";
import {lockWallet} from "@/lib/marketplace-rules";
import {CheckoutError} from "@/lib/checkout-pricing";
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
import { courierCoversTrip } from "@/lib/courier-area";
import { deliveryHandoverCode, matchesHandoverCode, newHandoverNonce, normalizeHandoverCode } from "@/lib/delivery-handover";
import { ACTIVE_DELIVERY_STATES } from "@/lib/dispatch-rules";
import { resolveGooglePin } from "@/lib/resolve-google-pin";
import { googleDirectionsUrl, validMapPoint } from "@/lib/google-maps";
import { distanceMeters } from "@/lib/marketplace-rules";
import { indiaSchoolDate } from "@/lib/scoofoo-rules";
import { scheduleEntityPush } from "@/lib/web-push";
import {
  ASAP_CARRYING_STATES, ASAP_MAX_RUPEES, ASAP_MAX_KM,
  ASAP_OFFER_MS, asapDistanceAllowed, asapParcelFits, validTiffinWeight, asapVehicleAllowed
} from "@/lib/asap-rules";

import {normalizeKitchenImage} from "@/lib/kitchen-branding";
import {photoKey} from "@/lib/asap-evidence";

function checkedPhoto(value?:string) {
  if(!value)throw new AsapError("Add a delivery photo in the latest app or at paustik.in.",400);
  try {return normalizeKitchenImage(value,{maxLength:280000,maxDimension:640,maxChunk:210000});}
  catch {throw new AsapError("Choose a valid JPG, PNG or WebP with the photo picker.",400);}
}

import {distanceFare} from "@/lib/delivery-fares";
const create = z.object({
  expectedFare:z.number().int().positive().optional(),
  action: z.literal("create"),coupon:z.string().trim().toUpperCase().max(40).optional(),discountPaise:z.number().int().nonnegative().default(0), feePaise:z.number().int().optional(), business:z.boolean().optional(), serviceFeePaise:z.literal(ASAP_INTERNAL_FEE_PAISE),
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
const fareRequest=create.pick({pickupAddressId:true,dropoff:true,dropoffArea:true,latitude:true,longitude:true,mapLink:true}).extend({action:z.literal("fare")});
const change = z.object({ feePaise:z.number().int().optional(),
  action: z.enum(["accept", "decline", "pickup", "deliver", "cancel", "reoffer"]),
  id: z.uuid(), version: z.number().int().positive(),
  photo: z.unknown().optional(),
  extra: z.number().int().min(0).max(250).optional(),
  cashReceived: z.literal(true).optional(),
  otp: z.string().max(32).transform(normalizeHandoverCode).pipe(z.string().regex(/^\d{6}$/)).optional()
});
class AsapError extends Error {
  constructor(message: string, public status = 409) { super(message); }
}
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: {"Cache-Control": "private, no-store"} });
const senderRole = (role: string) => role === "CUSTOMER" || role === "MOTHER";
async function resolveDropoff(input: z.infer<typeof create>|z.infer<typeof fareRequest>) {
  if (input.latitude !== undefined && input.longitude !== undefined) {
    return {latitude:input.latitude, longitude:input.longitude};
  }
  if (input.mapLink) {
    const pin = await resolveGooglePin(input.mapLink);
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
  const routeAccess = asapLocationAccess(access, row.status);
  return {
    serviceFeePaise:row.serviceFeePaise,serviceFeePaid:Boolean(row.serviceFeeCapturedAt),serviceFeeCheckoutStarted:Boolean(row.serviceFeeOrderId),serviceFeeRefunded:Boolean(row.serviceFeeRefundedAt),...(access==="admin"?{serviceFeeProcessorPaise:row.serviceFeeProcessorPaise}:{}),
    businessFeePaise:row.businessFeePaise,...(access==="admin"&&row.businessFeePaise?{businessAccount:row.senderId}:{}),
    id: row.id, version: row.version, status: row.status === "OFFERED" && !open ? "UNCLAIMED" : row.status,
    offerEndsAt: row.offerEndsAt, category: row.category, sizeCm: row.sizeCm, grams: row.grams,
    discountPaise:row.discountPaise,distanceMeters: access === "owner" || access === "admin" ? row.distanceMeters : approximateDistanceKm(row.distanceMeters / 1000) * 1000, payoutRupees: row.payoutRupees,
    cashAtDropoff: row.cashAtDropoff, cashReceivedAt: row.cashReceivedAt,
    pickup: routeAccess.pickup ? row.pickup : row.pickupArea,
    dropoff: routeAccess.dropoff ? row.dropoff : "Destination area withheld until collection",
    ...((routeAccess.pickup || routeAccess.dropoff) && {description: row.description}),
    ...(access === "courier" && routeAccess.pickup && {pickupNavigation: googleDirectionsUrl({latitude:Number(row.pickupLatitude),longitude:Number(row.pickupLongitude)})}),
    ...(access === "courier" && routeAccess.dropoff && {dropoffNavigation: googleDirectionsUrl({latitude:Number(row.dropoffLatitude),longitude:Number(row.dropoffLongitude)})}),
    ...(access === "owner" && {photoKey:photoKey(row)}),
    ...(access === "owner" && row.status === "ACCEPTED" && {
      pickupCode: deliveryHandoverCode(handoverId(row.id, "pickup"), row.handoverNonce)
    }),
    ...(access === "owner" && row.status === "PICKED_UP" && {
      deliveryCode: deliveryHandoverCode(handoverId(row.id, "deliver"), row.handoverNonce)
    })
  };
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
      const offers:{code:string;discountPaise:number}[]=[];
      if(user.role==="CUSTOMER"&&new URL(request.url).searchParams.has("checkout")){
        const funds=await prisma.$transaction(tx=>checkoutFunds(tx,user.id));
        offers.push({code:"PAUSTIK:WALLET",discountPaise:asapCredit(Math.round(funds.available*100))});
      }
      return reply({shipments:rows.map(row => project(row, "owner")), addresses,offers});
    }
    if (user.role === "ADMIN") {
      const rows = await prisma.asapShipment.findMany({orderBy:{createdAt:"desc"}, take:50});
      return reply({shipments:rows.map(row => project(row,"admin")),externalProviders:externalDeliveryProviders});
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
      available:available.filter(row => courierCoversTrip(agent,pickupPin(row),{latitude:row.dropoffLatitude,longitude:row.dropoffLongitude})).map(row => project(row,"offer"))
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
  const parsed = z.discriminatedUnion("action", [create, fareRequest, change,z.object({action:z.literal("availability"),slot:z.enum(["businessAfternoon","businessEvening"]),enabled:z.boolean()})]).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({error:"Check the request details and enter the current six-digit pickup or receiving code."},400);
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
    if(input.action==="fare"){
      if(!senderRole(user.role))throw new AsapError("Sender account required.",403);
      const start=await prisma.address.findFirst({where:{id:input.pickupAddressId,userId:user.id},select:{latitude:true,longitude:true}});
      if(start?.latitude==null||start.longitude==null)throw new AsapError("Choose a saved pickup pin.",400);
      const pin=await resolveDropoff(input);
      const meters=distanceMeters({latitude:Number(start.latitude),longitude:Number(start.longitude)},pin);
      if(!asapDistanceAllowed(meters))throw new AsapError("Check the delivery radius.",400);
      return reply({fare:distanceFare(meters)});
    }
    if (input.action === "create") {
      if (!senderRole(user.role)) throw new AsapError("Use a Paustik customer or kitchen account.",403);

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
        const existing = await tx.asapShipment.findFirst({where:{senderId:user.id, status:{in:["FEE_PENDING","OFFERED",...ASAP_CARRYING_STATES]}}});
        if (existing) throw new AsapError("Complete, re-offer or cancel your existing ASAP request first.");
        const address = await tx.address.findFirst({where:{id:input.pickupAddressId,userId:user.id}});
        if (address?.latitude == null || address.longitude == null) throw new AsapError("Choose a saved pickup address with a map pin.",400);
        const start = {latitude:Number(address.latitude),longitude:Number(address.longitude)};
        const meters = distanceMeters(start,dropoffPin);
        if (!asapDistanceAllowed(meters)) throw new AsapError(`Choose a different drop-off within ${ASAP_MAX_KM} km straight-line distance.`,400);
        const fare=distanceFare(meters);
        if(input.expectedFare!==fare||input.business&&input.feePaise!==businessFee(fare))throw new AsapError("Distance or fare changed. Review the updated delivery.");
        if(input.coupon && input.coupon!=="PAUSTIK:WALLET")throw new AsapError("Promotional discounts are unavailable for new ASAP deliveries. Use funded Paustik Pay credit.");
        const kind=input.coupon==="PAUSTIK:WALLET"?"wallet":null;
        if(kind&&user.role!=="CUSTOMER")throw new AsapError("Customer account required.",403);
        if(kind)await lockWallet(tx,user.id);
        const discountPaise=kind?Math.min(fare*100,asapCredit(Math.round((await checkoutFunds(tx,user.id)).available*100))):0;
        if((kind&&!discountPaise)||discountPaise!==input.discountPaise)throw new AsapError("Review your updated delivery credit.");
        const row = await tx.asapShipment.create({data:{discountPaise,status:"FEE_PENDING",serviceFeePaise:ASAP_INTERNAL_FEE_PAISE,
          id:randomUUID(), senderId:user.id, evidence:{create:{reference}},
          pickup:[address.addressLine1,address.addressLine2,address.locality,address.city,address.pinCode].filter(Boolean).join(", "),
          pickupArea:[address.locality,address.city].join(", "), dropoff:[input.dropoff,input.dropoffArea].filter(Boolean).join(", "), dropoffArea:input.dropoffArea,
          pickupLatitude:start.latitude,pickupLongitude:start.longitude,
          dropoffLatitude:dropoffPin.latitude,dropoffLongitude:dropoffPin.longitude,
          category:input.category,description:input.description,sizeCm:input.sizeCm??[],grams:input.grams,
          distanceMeters:Math.round(meters),payoutRupees:fare,businessFeePaise:input.business?businessFee(fare):0,
          cashAtDropoff:input.cashAtDropoff === true,
          offerEndsAt:new Date(Date.now()+ASAP_OFFER_MS), handoverNonce:newHandoverNonce()
        }});
        if(kind)await reserveAsap(tx,user.id,row.id,kind,discountPaise);
        // The booking is offered only after its separate service fee is verified.
        return row;
      });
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
          if (!["FEE_PENDING","OFFERED","ACCEPTED"].includes(row.status)) throw new AsapError("Cancel is only available before pickup.");
          if (row.courierId) await lockCourier(tx,row.courierId);
          if(row.discountPaise&&!row.redemptionId)await lockWallet(tx,row.senderId);
          await tx.asapShipment.update({where:{id:row.id},data:{status:"CANCELLED",redemptionId:null}});
          await refundAsapServiceFee(tx,row);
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
            !courierCoversTrip(currentAgent,pickupPin(row),{latitude:row.dropoffLatitude,longitude:row.dropoffLongitude})) throw new AsapError("Go online with an eligible vehicle and coverage to respond.",403);
        if (row.status !== "OFFERED" || row.offerEndsAt.getTime() <= Date.now() ||
            row.declinedBy.includes(agent.id)) throw new AsapError("This offer is no longer available.");
        if (action === "decline") {
          await tx.asapShipment.update({where:{id:row.id},data:{declinedBy:{push:agent.id}}});
          return {changed:true};
        }
        if((await linkedOrderParties(currentAgent.userId,tx)).customers.includes(row.senderId))throw new AsapError("You cannot accept a shipment from your own account.",403);
        const slot=businessSlot();
        if(row.businessFeePaise && (!slot || !currentAgent[slot] || !currentAgent.isAvailable || await tx.delivery.findFirst({where:{agentId:agent.id,...businessConflict()},select:{id:true}})))throw new AsapError("This job is outside your availability or overlaps a scheduled delivery.");
        if(row.serviceFeePaise>0&&!row.serviceFeeCapturedAt)throw new AsapError("The delivery fee has not been verified.");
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
        return {error:"Incorrect code for this shipment and handover step. Ask the sender for the current pickup or receiving code, then try again.",status:failedAttempts >= 5 ? 429 : 400};
      }
      // OTP and assignment are the handover gates. Optional photo storage is
      // performed after commit so capture, invalid images or storage failures cannot roll back delivery.
      const stage=action==="pickup"?"pickup":"delivered";
      await tx.asapShipment.update({where:{id:row.id},data:{
        status:action === "pickup" ? "PICKED_UP" : "DELIVERED",failedAttempts:0,lockedUntil:null,
        ...(recordCashReceipt && {cashReceivedAt:new Date()})
      }});
      if(action==="deliver"&&row.discountPaise&&!row.redemptionId){
        await lockWallet(tx,row.senderId);
        await settleAsap(tx,row);
      }
      if (action === "deliver") await tx.deliveryAgentProfile.update({where:{id:agent.id},data:{completedDeliveries:{increment:1}}});
      return {changed:true,photoUpload:{id:row.id,stage,category:row.category} as const};
    });
    if (result.error) return reply({error:result.error},result.status);
    if (result.notify) scheduleEntityPush([result.notify]);
    let photoWarning:string|undefined;
    if(result.photoUpload && input.photo != null && input.photo !== ""){
      const {id,stage,category}=result.photoUpload;
      try {
        const image=checkedPhoto(typeof input.photo==="string"&&input.photo.length<=280000?input.photo:undefined);
        const prior=await prisma.asapEvidence.findUnique({where:{shipmentId:id},select:{reference:true,pickup:true}});
        if(prior?.reference===image||prior?.pickup===image)throw new Error("Choose a new photo.");
        const evidence=stage==="pickup"?{pickup:image,pickupVerified:false}:{delivered:image,deliveredVerified:false};
        await prisma.asapEvidence.upsert({where:{shipmentId:id},create:{shipmentId:id,...evidence},update:evidence});
        const reference=stage==="pickup"?prior?.reference:prior?.pickup??prior?.reference;
        if(category==="FOOD"&&reference)after(async()=>{
          if(await verifyFoodPhoto(image,{kind:"tiffin",reference})!=="VERIFIED")return;
          await prisma.asapEvidence.updateMany({where:{shipmentId:id,[stage]:image},data:stage==="pickup"?{pickupVerified:true}:{deliveredVerified:true}}).catch(()=>{});
        });
      }catch{photoWarning="Handover confirmed. Optional photo could not be saved; no further action is required.";}
    }
    return reply({changed:true,...(photoWarning?{photoWarning}:{})});
  } catch (error) {
    if(error instanceof CheckoutError)return reply({error:error.message},409);
    if (error instanceof AsapError) return reply({error:error.message},error.status);
    console.error("ASAP dispatch update failed", error instanceof Error ? error.name : "Unknown error");
    return serviceUnavailable();
  }
}
