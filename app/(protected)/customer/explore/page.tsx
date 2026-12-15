import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { CustomerHighlights } from "@/components/customer-highlights";
import { MealShortcuts } from "@/components/meal-shortcuts";
import { UiText } from "@/components/ui-language";

export default async function ExplorePaustikPage() {
  await requireRole("CUSTOMER");
  return <main className="dashboard-shell customer-dashboard">
    <header className="kitchen-section-heading">
      <div><h1><UiText text="Explore Paustik"/></h1></div>
      <Link className="text-link" href="/customer/dashboard"><UiText text="Back to home"/> →</Link>
    </header>
    <CustomerHighlights/>
    <MealShortcuts customer/>
  </main>;
}
