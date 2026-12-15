import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {FoodMarketplace} from "@/components/food-marketplace";
import {UiText} from "@/components/ui-language";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{product?:string}>}){await requireRole("CUSTOMER");const raw=(await searchParams).product;const product=typeof raw==="string"?raw.trim().slice(0,80):"";return <main className="dashboard-shell market-shop-page"><header className="market-shop-heading"><h1><UiText text="Homemade products"/></h1><Link href="/customer/dashboard"><UiText text="Back to app"/> →</Link></header><FoodMarketplace key={product} role="CUSTOMER" initialSearch={product}/></main>;}
