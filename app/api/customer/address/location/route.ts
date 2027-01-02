import { isPracticeDeliveryAddress } from "@/lib/practice-delivery-address";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { addressIdentityKey, distinctSavedAddresses, savedAddressOrder } from "@/lib/saved-address-identity";

export const runtime = "nodejs";
const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  recipientName: z.string().trim().min(2).max(100), phone: z.string().trim().regex(/^[+0-9 ()-]{8,20}$/),
  addressLine1: z.string().trim().min(4).max(160), locality: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100), pinCode: z.string().trim().regex(/^[1-9]\d{5}$/),
  latitude: z.number().min(-90).max(90).nullable(), longitude: z.number().min(-180).max(180).nullable(),
}).refine(value => (value.latitude === null) === (value.longitude === null));

const locationSchema = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), consent: z.literal(true), addressId: z.string().uuid().optional(), replacePin: z.literal(true).optional() }).refine(value=>!value.replacePin||Boolean(value.addressId));

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active customer account is required." }, { status: 403 });
  try {
    if (new URL(request.url).searchParams.get("list") === "1") {
      const addresses = await prisma.address.findMany({ where:{userId:user.id}, orderBy:savedAddressOrder, take:60,
        select:{id:true,label:true,recipientName:true,phone:true,addressLine1:true,addressLine2:true,locality:true,city:true,pinCode:true,isDefault:true,latitude:true,longitude:true} });
      return NextResponse.json({ addresses:distinctSavedAddresses(addresses.filter(address => !isPracticeDeliveryAddress(address))).map(({id,label,recipientName,addressLine1,locality,city,pinCode,isDefault,latitude,longitude}) => ({id,label,recipientName,addressLine1,locality,city,pinCode,isDefault,pinned:latitude!==null&&longitude!==null})) }, { headers:{"Cache-Control":"private, no-store"} });
    }
    const found = await prisma.address.findFirst({ where: { userId: user.id }, orderBy: savedAddressOrder, select: { id: true, label:true, latitude: true, longitude: true, locality: true, city: true, pinCode: true, addressLine1: true, recipientName: true, phone: true } });
    const address = found && !isPracticeDeliveryAddress(found) ? found : null;
    return NextResponse.json({ pinned: Boolean(address?.latitude !== null && address?.latitude !== undefined && address?.longitude !== null && address?.longitude !== undefined), address: address ? address.locality + ", " + address.city : null, pinCode: address?.pinCode ?? null, details: address && new URL(request.url).searchParams.get("details") === "1" ? {
      label:address.label, recipientName: address.recipientName, phone: address.phone, addressLine1: address.addressLine1,
      locality: address.locality, city: address.city, pinCode: address.pinCode,
      latitude: address.latitude == null ? null : Number(address.latitude),
      longitude: address.longitude == null ? null : Number(address.longitude),
    } : null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Paustik customer delivery pin could not load.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active customer account is required." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Allow location access to set your delivery pin." }, { status: 400 }); }
  const parsed = locationSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Location consent and a valid delivery coordinate are required." }, { status: 400 });
  try {
    // Pin the selected saved address, not a postcode estimate or another address.
    // Preserve the historical address referenced by existing orders.
    const pin = parsed.data;
    const result = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"customer-address:" + user.id}, 0))`;
      const address = await tx.address.findFirst({where:{userId:user.id,...(pin.addressId?{id:pin.addressId}:{})},orderBy:savedAddressOrder});
      if (!address || isPracticeDeliveryAddress(address)) return null;
      // Only explicit correction can select a new pin for an already pinned address.
      // Never mutate coordinates on historical orders: reuse or create an address snapshot.
      if (pin.addressId && address.latitude !== null && address.longitude !== null && !pin.replacePin) return address.id;
      const {userId,label,recipientName,phone,addressLine1,addressLine2,locality,city,pinCode,isDefault} = address;
      const value={userId,label,recipientName,phone,addressLine1,addressLine2,locality,city,pinCode,latitude:pin.latitude,longitude:pin.longitude};
      const candidates=await tx.address.findMany({where:{userId,pinCode},orderBy:savedAddressOrder});
      const existing=candidates.find(candidate=>addressIdentityKey(candidate)===addressIdentityKey(value));
      if (existing?.id===address.id) return address.id;
      if (isDefault) await tx.address.updateMany({where:{userId,isDefault:true},data:{isDefault:false}});
      if (existing) {
        if(isDefault) await tx.address.update({where:{id:existing.id},data:{isDefault:true}});
        return existing.id;
      }
      const saved=await tx.address.create({data:{...value,isDefault},select:{id:true}});
      return saved.id;
    });
    return result ? NextResponse.json({saved:true,addressId:result,message:"Delivery pin saved."},{headers:{"Cache-Control":"private, no-store"}}) :
      NextResponse.json({error:pin.addressId?"Address not found.":"Add a delivery address before setting a drop-off pin."},{status:pin.addressId?404:409});
  } catch (error) {
    console.error("Paustik customer delivery pin save failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}


export async function PATCH(request: Request) {
  const denied = rejectCrossOrigin(request);
  if (denied) return denied;
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") {
    return NextResponse.json({ error: "An active customer account is required." }, { status: 403 });
  }
  const input = addressSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Enter your address, city, a six-digit postal PIN and a contact number." }, { status: 400 });
  try {
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"customer-address:" + user.id}, 0))`;
      const value = input.data;
      const candidates=await tx.address.findMany({where:{userId:user.id,pinCode:value.pinCode},orderBy:savedAddressOrder});
      const existing=candidates.find(address=>addressIdentityKey(address)===addressIdentityKey(value));
      if(existing?.isDefault)return;
      await tx.address.updateMany({where:{userId:user.id,isDefault:true},data:{isDefault:false}});
      if(existing) await tx.address.update({where:{id:existing.id},data:{isDefault:true}});
      else await tx.address.create({data:{...value,userId:user.id,isDefault:true}});
    });
    return NextResponse.json({ saved: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return serviceUnavailable();
  }
}

export async function PUT(request: Request) {
  const blocked = rejectCrossOrigin(request);
  if (blocked) return blocked;
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") return NextResponse.json({error:"Customer sign-in required."},{status:403});
  const parsed = z.object({id:z.string().uuid()}).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({error:"Choose a saved address."},{status:400});
  try {
    const found = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${"customer-address:" + user.id}, 0))`;
      const address = await tx.address.findFirst({where:{id:parsed.data.id,userId:user.id}});
      if (!address || isPracticeDeliveryAddress(address)) return false;
      await tx.address.updateMany({where:{userId:user.id,isDefault:true,id:{not:address.id}},data:{isDefault:false}});
      if (!address.isDefault) await tx.address.update({where:{id:address.id},data:{isDefault:true}});
      return true;
    });
    return found ? NextResponse.json({saved:true}) : NextResponse.json({error:"Address not found."},{status:404});
  } catch { return serviceUnavailable(); }
}
