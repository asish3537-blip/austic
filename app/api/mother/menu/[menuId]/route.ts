import {lockMenu,checkMealName,DuplicateName} from "@/lib/unique-menu-names";
import {menuPrice} from "@/lib/menu-price";
import {slotAllowed} from "@/lib/service-windows";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin, serviceUnavailable } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { isNonVegetarianMeal, kitchenStartingPrice, MEAL_PRICE_TIERS } from "@/lib/marketplace-rules";

export const runtime = "nodejs";

const updateSchema = z.object({
  name: z.string().trim().min(3).max(90),
  description: z.string().trim().max(800).optional().default(""),
  oneTimeOnly: z.boolean().default(false),
  tier: z.enum(["BASE", "EGG", "CHEESE", "CHICKEN", "DESI_CHICKEN", "MUTTON", "MUSHROOM", "SEAFOOD"]),
  mealPeriod:z.enum(["BREAKFAST","LUNCH","DINNER"]).default("LUNCH"),
  components: z.array(z.string().trim().min(1).max(70)).max(3).default([]),
  price: z.number().finite().min(1).max(1000000),
  deliveryTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  servings: z.number().int().min(0).max(200),
  isAvailable: z.boolean(),
  ingredients:z.string().max(500).optional(),
  allergens:z.string().max(300).optional(),
}).superRefine((meal, context) => {
  if(!slotAllowed(meal.mealPeriod,meal.deliveryTime))context.addIssue({code:"custom",message:"Use breakfast 06:00–10:59, lunch 11:00–16:59 or dinner 17:00–21:00 IST."});
});

export async function PATCH(request: Request, context: { params: Promise<{ menuId: string }> }) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "MOTHER" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active mother account is required." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Enter the updated meal details." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Check the meal details." }, { status: 400 });
  const { menuId } = await context.params;
  try {
    const mother = await prisma.motherProfile.findUnique({ where: { userId: user.id }, select: { id: true, kitchen: { select: { id: true, verificationStatus: true, isAcceptingOrders: true } } } });
    if (!mother?.kitchen) return NextResponse.json({ error: "Kitchen profile not found." }, { status: 404 });
    const menu = await prisma.menu.findFirst({ where: { id: menuId, kitchenId: mother.kitchen.id }, include: { meal: true, cycle: true } });
    if (!menu) return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
    const previousPrice = Number(menu.meal.kitchenNet ?? menu.meal.price);
    const changedPriceOrType = parsed.data.price !== previousPrice || parsed.data.tier !== menu.meal.tier || parsed.data.mealPeriod !== menu.mealPeriod || menu.meal.oneTimeOnly;
    const minimum = menu.meal.kitchenNet==null ? MEAL_PRICE_TIERS[parsed.data.tier].startingPrice : kitchenStartingPrice(parsed.data.mealPeriod,parsed.data.tier);
    if (!parsed.data.oneTimeOnly && changedPriceOrType && parsed.data.price < minimum) return NextResponse.json({error:"This meal starts at ₹" + minimum + "."},{status:400});
    const canPublish = mother.kitchen.verificationStatus === "APPROVED" && mother.kitchen.isAcceptingOrders && menu.cycle.status === "PUBLISHED";
    await prisma.$transaction(async tx=>{
      await lockMenu(tx,menu.kitchenId);
      await checkMealName(tx,menu.kitchenId,parsed.data.name,[{serviceDate:menu.serviceDate,mealPeriod:parsed.data.mealPeriod}],menu);
      await tx.meal.update({ where: { id: menu.mealId }, data: {
        ...(parsed.data.ingredients!==undefined?{ingredients:parsed.data.ingredients.split(",").map(v=>v.trim()).filter(Boolean)}:{}),
        ...(parsed.data.allergens!==undefined?{allergens:parsed.data.allergens.split(",").map(v=>v.trim()).filter(Boolean)}:{}),
        name: parsed.data.name,
        description: parsed.data.description || null,
        category: isNonVegetarianMeal(parsed.data.tier) ? "NON_VEGETARIAN" : "VEGETARIAN",
        tier: parsed.data.tier,
        oneTimeOnly: parsed.data.oneTimeOnly,
        components: parsed.data.components,
        ...(menu.meal.kitchenNet==null?{price:parsed.data.price}:{price:menuPrice(parsed.data.price),kitchenNet:parsed.data.price}),
        isAvailable: parsed.data.isAvailable && canPublish,
      } });
      await tx.menu.update({ where: { id: menu.id }, data: {
        stockCount: parsed.data.servings,
        mealPeriod:parsed.data.mealPeriod,
        deliveryTime: parsed.data.deliveryTime,
        isAvailable: parsed.data.isAvailable && canPublish && parsed.data.servings > 0,
      } });
    });
    return NextResponse.json({ updated: true, published: canPublish });
  } catch (error) {
    if(error instanceof DuplicateName)return NextResponse.json({error:error.message},{status:409});
    console.error("Paustik menu update failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ menuId: string }> }) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  const user = await getCurrentUser();
  if (!user || user.role !== "MOTHER" || user.status !== "ACTIVE") return NextResponse.json({ error: "An active mother account is required." }, { status: 403 });
  const { menuId } = await context.params;
  try {
    const mother = await prisma.motherProfile.findUnique({ where: { userId: user.id }, select: { kitchen: { select: { id: true } } } });
    if (!mother?.kitchen) return NextResponse.json({ error: "Kitchen profile not found." }, { status: 404 });
    const menu = await prisma.menu.findFirst({ where: { id: menuId, kitchenId: mother.kitchen.id }, select: { id: true } });
    if (!menu) return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
    await prisma.menu.update({ where: { id: menu.id }, data: { isAvailable: false, stockCount: 0 } });
    return NextResponse.json({ removed: true });
  } catch (error) {
    console.error("Paustik menu item removal failed.", error instanceof Error ? error.name : "unknown error");
    return serviceUnavailable();
  }
}
