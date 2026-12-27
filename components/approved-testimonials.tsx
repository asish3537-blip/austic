import "server-only";
import { prisma } from "@/lib/prisma";
import { UiText } from "./ui-language";
import { DEMO_MARKET_PREFIX } from "@/lib/demo-economics";

// A review is never public by default. Only an administrator who has obtained
// permission to publish its comment should add its rating UUID to this list.
export async function ApprovedTestimonials({compact=false}:{compact?:boolean}={}) {
  const ids = [...new Set((process.env.PAUSTIK_APPROVED_TESTIMONIAL_IDS || "").split(",").map(value => value.trim()).filter(value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)))].slice(0, 20);
  if (!ids.length || !process.env.DATABASE_URL) return null;
  const rows = await prisma.rating.findMany({
      where: {
        id: { in: ids },
        author: { role: "CUSTOMER", status: "ACTIVE", pilotWorkspace: null, email: { not: { endsWith: "@paustik.invalid" } } },
        order: { status: "DELIVERED", NOT: [{ orderNumber: { startsWith: "TEST-" } }, { orderNumber: { startsWith: DEMO_MARKET_PREFIX } }] },
        mealScore: { gte: 1, lte: 5 },
        comment: { not: null },
      },
      select: { id: true, authorId: true, comment: true, mealScore: true, order: { select: { customerId: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }).catch(() => []);
  const reviews = rows.filter(row => row.authorId === row.order.customerId && Boolean(row.comment?.trim()) && !/^(?:\[?(?:DEMO|TEST)(?:\b|\]))/i.test(row.comment!.trim())).slice(0, 3);
  if (!reviews.length) return null;
  return <section className={"approved-testimonials"+(compact?" pk-compact-testimonials":"")} aria-label={compact?"Approved customer reviews":undefined} aria-labelledby={compact?undefined:"paustik-testimonials-title"}>
      {!compact&&<h2 id="paustik-testimonials-title"><UiText text="Families trust Paustik"/></h2>}
      <p><UiText text="Approved feedback from customers who received their meals."/></p>
      <div className="approved-testimonial-grid">{reviews.map(review => <article className="approved-testimonial-card" key={review.id}>
        <span aria-hidden="true" className="testimonial-quote-mark">“</span>
        <blockquote>{review.comment}</blockquote>
        <div className="testimonial-attribution"><span className="testimonial-initial" aria-hidden="true">✓</span><div><strong><UiText text="Verified customer"/></strong><small aria-label={"Meal rating "+review.mealScore+" out of 5"}>{"★".repeat(review.mealScore || 0)} · {review.mealScore}/5</small></div></div>
      </article>)}</div>
    </section>;
}
