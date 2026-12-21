import { randomBytes, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { weekEnd, weekMenus } from "./tasting-week";
import { PILOT_KITCHENS } from "./pilot-catalog";
import { pilotCheckoutPrice } from "./pilot-checkout-price";
import { indiaDate } from "./service-windows";
import type { Prisma } from "@/app/generated/prisma/client";

// No Paustik login or business permissions. Only the pilot endpoint accepts this cookie.
export async function tastingAccount(start: boolean, accountId?: string) {
  const jar = await cookies();
  const saved = jar.get("paustik_tasting")?.value;
  const token = accountId ? "member:" + accountId :
    saved && /^[a-f0-9]{64}$/.test(saved) ? saved : start ? randomBytes(32).toString("hex") : null;
  if (!token) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const email = "week26-" + hash.slice(0,48) + "@paustik.invalid";
  const find = { where: {email,identityOwnerId:null}, select: {id:true, status:true, name:true} };
  const name = "[TEST] Tasting week " + hash.slice(0,6);
  const existing = await prisma.user.findFirst(find);
  if (existing) return existing.status === "SUSPENDED" && existing.name === name ? existing : null;
  if (!start) return null;

  const user = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended('paustik-tasting-dec26',0))`;
    const prior = await tx.user.findFirst(find);
    if (prior) return prior.status === "SUSPENDED" && prior.name === name ? prior : null;
    if (await tx.user.count({where:{email:{startsWith:"week26-",endsWith:"@paustik.invalid"}}}) >= 250) {
      throw new Error("This tasting group is full.");
    }
    const kitchen = PILOT_KITCHENS[0];
    const meal = kitchen.meals[0];
    const bill = pilotCheckoutPrice(meal.price,1,1);
    return tx.user.create({
      select: {id:true},
      data: {
        name, email, role:"CUSTOMER", status:"SUSPENDED",
        passwordHash: "disabled-" + randomBytes(32).toString("hex"),
        pilotWorkspace: {create: {
          menus: weekMenus as unknown as Prisma.InputJsonValue,
          orders: {create: {
            requestKey: crypto.randomUUID(), quantity:1, status:"DELIVERED", paymentStatus:"SIMULATED",
            pickupCode:"", deliveryCode:"", amountPaise:bill.totalPaise,
            events:[{status:"DELIVERED",detail:"Example delivery",at:new Date().toISOString()}],
            snapshot:{...bill, example:true, pilot:true, kitchenId:kitchen.id,kitchenName:kitchen.name,
              area:kitchen.area,mealId:meal.id,mealName:meal.name,foodPrice:meal.price,days:1,dates:[indiaDate()]}
          }}
        }}
      }
    });
  });
  if (user && !accountId) jar.set("paustik_tasting",token,{
    path:"/api/pilot",secure:process.env.NODE_ENV==="production",httpOnly:true,sameSite:"lax",expires:weekEnd
  });
  return user;
}
