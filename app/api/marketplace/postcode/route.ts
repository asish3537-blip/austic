import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { serviceUnavailable } from "@/lib/http";

const headers = { "Cache-Control": "private, no-store" };
export async function GET(request: Request) {
  const postcode = z.string().regex(/^[1-9][0-9]{5}$/).safeParse(new URL(request.url).searchParams.get("postcode"));
  if (!postcode.success) return NextResponse.json({ error: "Enter a valid six-digit postal PIN code." }, { status: 400, headers });
  try {
    // Expose a yes/no coverage hint, never kitchen identities, pins or addresses.
    const active = await prisma.kitchen.findFirst({
      where: { pinCode: postcode.data, verificationStatus:"APPROVED", isAcceptingOrders:true, latitude:{not:null}, longitude:{not:null}, mother:{user:{status:"ACTIVE"}} },
      select: { id:true }
    });
    return NextResponse.json({ operational: Boolean(active) }, { headers });
  } catch { return serviceUnavailable(); }
}
