import { isPracticeDeliveryAddress } from "@/lib/practice-delivery-address";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
const addressSchema = z.object({
  recipientName: z.string().trim().min(2).max(100), phone: z.string().trim().regex(/^[+0-9 ()-]{8,20}$/),
  addressLine1: z.string().trim().min(4).max(160), locality: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100), pinCode: z.string().trim().regex(/^[1-9]\d{5}$/),
  latitude: z.number().min(-90).max(90).nullable(), longitude: z.number().min(-180).max(180).nullable(),
}).refine(value => (value.latitude === null) === (value.longitude === null));

const locationSchema = z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), consent: z.literal(true) });

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "CUSTOMER" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active customer account is required." }, { status: 403 });
  try {
    const found = await prisma.address.findFirst({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }], select: { id: true, latitude: true, longitude: true, locality: true, city: true, pinCode: true, addressLine1: true, recipientName: true, phone: true } });
    const address = found && !isPracticeDeliveryAddress(found) ? found : null;
    return NextResponse.json({ pinned: Boolean(address?.latitude !== null && address?.latitude !== undefined && address?.longitude !== null && address?.longitude !== undefined), address: address ? address.locality + ", " + address.city : null, pinCode: address?.pinCode ?? null, details: address && new URL(request.url).searchParams.get("details") === "1" ? {
      recipientName: address.recipientName, phone: address.phone, addressLine1: address.addressLine1,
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
    const address = await prisma.address.findFirst({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] });
    if (!address) return NextResponse.json({ error: "Add a delivery address before setting a drop-off pin." }, { status: 409 });
    await prisma.address.update({ where: { id: address.id }, data: { latitude: parsed.data.latitude, longitude: parsed.data.longitude } });
    return NextResponse.json({ saved: true, message: "Delivery pin saved. It will be shared with the courier assigned to your order." });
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
      const current = await tx.address.findFirst({ where: { userId: user.id, isDefault: true } });
      const value = input.data;
      if (current && current.recipientName === value.recipientName && current.phone === value.phone &&
          current.addressLine1 === value.addressLine1 && current.locality === value.locality && current.city === value.city && current.pinCode === value.pinCode &&
          (current.latitude == null ? null : Number(current.latitude)) === value.latitude &&
          (current.longitude == null ? null : Number(current.longitude)) === value.longitude) return;
      await tx.address.updateMany({ where: { userId: user.id, isDefault: true }, data: { isDefault: false } });
      await tx.address.create({ data: { ...value, userId: user.id, isDefault: true } });
    });
    return NextResponse.json({ saved: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return serviceUnavailable();
  }
}
