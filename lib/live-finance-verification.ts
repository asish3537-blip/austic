import "server-only";
import {prisma} from "@/lib/prisma";
import {razorpayConfig} from "@/lib/razorpay";
import {manualConfig} from "@/lib/manual-upi";
import {payoutReadiness} from "@/lib/razorpayx";

type PaymentSummary={count:number;gross:string;unmatched:number};
type PayoutSummary={pending:number;pendingAmount:string;allocationIssues:number;manualPaid:number;manualReceiptIssues:number;providerPaid:number;providerReceiptIssues:number};

// Admin-only caller. Aggregate references and amounts on the server; do not
// disclose payer names, payment IDs, destination IDs, secrets or bank details.
export async function liveFinanceVerification(){
 const key=razorpayConfig(),manual=manualConfig(),transfer=payoutReadiness();
 const settings={checkoutLive:Boolean(key?.id.startsWith("rzp_live_")),standardWebhook:Boolean(process.env.RAZORPAY_WEBHOOK_SECRET?.trim()),weeklyWebhook:Boolean(process.env.RAZORPAY_WEEKLY_WEBHOOK_SECRET?.trim()),manualEnabled:Boolean(manual),manualLimitPaise:manual?.limit??null,...transfer};
 try {
  const [[payments],[payouts]]=await Promise.all([
   prisma.$queryRaw<PaymentSummary[]>`
    SELECT count(*)::int AS count, COALESCE(sum(p.amount),0)::text AS gross,
      count(*) FILTER (WHERE
        COALESCE(p.provider_payment_id,w.provider_payment_id,'') !~ '^pay_[A-Za-z0-9]+$'
        OR NOT EXISTS (
          SELECT 1 FROM paustik_marketplace.payment_ledger_entries l
          WHERE l.payment_id=p.id AND l.order_id=p.order_id
            AND l.category='CUSTOMER_CHARGE' AND l.amount=p.amount AND l.currency=p.currency
        )
        OR (SELECT count(*) FROM paustik_marketplace.payment_ledger_entries l
              WHERE l.payment_id=p.id AND l.category='CUSTOMER_CHARGE') <> 1
      )::int AS unmatched
    FROM paustik_marketplace.payments p
    LEFT JOIN paustik_marketplace.weekly_payments w ON w.id=p.weekly_payment_id
    WHERE p.provider='razorpay' AND p.currency='INR'
      AND p.status IN ('CAPTURED','REFUNDED','PARTIALLY_REFUNDED')
      AND (p.idempotency_key LIKE 'razorpay:live:%' OR w.provider_order_ref LIKE 'razorpay:live:%')
   `,
   prisma.$queryRaw<PayoutSummary[]>`
    WITH totals AS (
      SELECT p.id,p.amount,p.status,p.provider_scope,p.provider_payout_id,p.provider_utr,p.week_cutoff,p.destination_id,
        p.user_id,p.idempotency_key,
        coalesce(sum(e.net_amount),0) AS reserved,
        count(e.id)::int AS rows,
        count(e.id) FILTER (WHERE e.user_id<>p.user_id OR e.status<>'AVAILABLE'
          OR o.status<>'DELIVERED' OR o.payment_status<>'CAPTURED'
          OR d.status IS DISTINCT FROM 'DELIVERED' OR d.delivered_at IS NULL
          OR p.week_cutoff IS NULL OR d.delivered_at>=p.week_cutoff
          OR EXISTS (SELECT 1 FROM paustik_marketplace.payment_ledger_entries l WHERE l.order_id=e.order_id AND (l.category='REFUND' OR l.reference LIKE 'dispute:%'))
        )::int AS invalid_rows
      FROM paustik_marketplace.payouts p
      LEFT JOIN paustik_marketplace.earnings e ON e.payout_id=p.id
      LEFT JOIN paustik_marketplace.orders o ON o.id=e.order_id
      LEFT JOIN paustik_marketplace.deliveries d ON d.order_id=o.id
      WHERE p.currency='INR'
      GROUP BY p.id
    ) SELECT
      count(*) FILTER (WHERE t.status IN ('PENDING','APPROVED','PROCESSING'))::int AS pending,
      coalesce(sum(t.amount) FILTER (WHERE t.status IN ('PENDING','APPROVED','PROCESSING')),0)::text AS "pendingAmount",
      count(*) FILTER (WHERE t.status IN ('PENDING','APPROVED','PROCESSING') AND (
        t.rows=0 OR t.reserved<>t.amount OR t.invalid_rows>0
        OR t.idempotency_key IS NULL OR t.idempotency_key NOT LIKE 'paustik-payout:%'
        OR NOT EXISTS (SELECT 1 FROM paustik_marketplace.payout_destinations d WHERE d.id=t.destination_id AND d.user_id=t.user_id AND d.active AND d.provider_scope=t.provider_scope)
      ))::int AS "allocationIssues",
      count(*) FILTER (WHERE t.status='PAID' AND t.provider_scope='manual-upi:v1')::int AS "manualPaid",
      count(*) FILTER (WHERE t.status='PAID' AND t.provider_scope='manual-upi:v1' AND NOT EXISTS
        (SELECT 1 FROM paustik_marketplace.manual_bank_receipts b WHERE b.payout_id=t.id AND b.kind='PAYMENT' AND b.amount_paise=t.amount*100 AND b.reference=t.provider_utr)
      )::int AS "manualReceiptIssues",
      count(*) FILTER (WHERE t.status='PAID' AND t.provider_scope IS DISTINCT FROM 'manual-upi:v1')::int AS "providerPaid",
      count(*) FILTER (WHERE t.status='PAID' AND t.provider_scope IS DISTINCT FROM 'manual-upi:v1' AND
        (t.provider_payout_id IS NULL OR t.provider_payout_id !~ '^pout_[A-Za-z0-9]+$' OR NULLIF(t.provider_utr,'') IS NULL)
      )::int AS "providerReceiptIssues"
    FROM totals t
   `
  ]);
  if(!payments||!payouts)throw Error("Missing verification summary");
  return {settings,payments,payouts,checkedAt:new Date().toISOString()};
 } catch {
  // Do not imply that failed reads have zero issues.
  console.error("Live finance verification unavailable");
  return {settings,payments:null,payouts:null,checkedAt:null};
 }
}
