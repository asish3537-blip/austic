import {getCurrentUser,roleHome} from "@/lib/auth";
import {redirect} from "next/navigation";
import type { Metadata } from "next";
import { DemoSignIn } from "@/components/demo-sign-in";

export const metadata: Metadata = { title: "Demo sign-in", robots: { index: false, follow: false } };

export default async function DemoSignInPage() {
 const user=await getCurrentUser();
 if(user)redirect(roleHome(user));
  return <DemoSignIn />;
}
