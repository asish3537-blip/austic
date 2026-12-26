import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {FoodMarketplace} from "@/components/food-marketplace";
import {UiText} from "@/components/ui-language";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{product?:string;kitchen?:string}>}){await requireRole("CUSTOMER");const query=await searchParams;const raw=query.product;const kitchen=typeof query.kitchen==="string"&&/^[0-9a-f-]{36}$/i.test(query.kitchen)?query.kitchen:undefined;const product=typeof raw==="string"?raw.trim().slice(0,80):"";return <main className="dashboard-shell market-shop-page"><header className="market-shop-heading"><h1><UiText text="Paustik Pantry"/></h1><Link href="/customer/dashboard"><UiText text="Back to app"/> →</Link></header><p className="pantry-caption"><UiText text="Pickles, snacks & packaged foods"/></p><FoodMarketplace key={product+String(kitchen)} role="CUSTOMER" initialSearch={product} kitchenId={kitchen}/></main>;}
