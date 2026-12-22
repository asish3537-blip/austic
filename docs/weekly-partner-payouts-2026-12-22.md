# Paustik weekly partner payouts and original-source refunds

**Implementation candidate — 22 December 2026**
Base production revision: `7c74be0a487e30dddc246eab5b7aa8fb9cfaff31`. Isolated development branch; not deployed and no live transfer initiated.

## Partner workflow

1. An ACTIVE, approved Mother Kitchen or Delivery Partner opens Earnings → Payouts & history.
2. Register a bank destination (holder, account number, repeated account number, IFSC) and/or a UPI ID. The Paustik server sends the details to RazorpayX Contacts and Fund Accounts. The application stores the provider reference and masked label only; no full bank account/UPI ID or card details are stored. Registration is not proof of ownership. Review the beneficiary in the provider dashboard before approving.
3. The weekly cutoff is Monday 00:00 India time. Completed, captured, manually reconciled orders before that cutoff are eligible; older unclaimed eligible earnings carry forward. Pending, reversed, refunded, test receipts and currently reserved entries cannot be withdrawn. Amounts are summed in integer paise. A request reserves exact earning rows transactionally; no estimates are paid.
4. The user selects the saved destination and requests payout. Active administrators receive an in-app notification (push if configured and permitted). They review delivered orders, settlement, fees, and destination in the Earnings desk.
5. Approve & transfer submits the recorded net earning to RazorpayX only when the live switch is enabled, the account scope is unchanged, and the reservation and partner remain eligible. Reject releases reservations before submission. Existing approval-only records without allocation/destination must be declined and recreated after review; legacy paid records without allocation are held for manual reconciliation.
6. Paustik stores provider payout ID, status, UTR and history. Existing authenticated cleanup checks known provider payout IDs; the admin can manually check, including attaching an existing payout ID after an ambiguous submission. No background job creates a new transfer.
7. A confirmed processed payout marks its reserved earnings paid. Provider failure/reversal releases the reservation without reinstating reversed earnings. A provider timeout holds the reservation for manual reconciliation: never click a new payout or create a new provider transfer to resolve uncertainty.

### Fee example (illustrative, using the current source settlement calculation)
A ₹100 food order has ₹10 recorded kitchen commission, leaving ₹90 kitchen earnings. The customer platform fee (₹7 in this example) is charged at checkout and is not deducted again from kitchen earnings. Delivery payouts use their separate recorded net earnings. Do not recompute commission using a changed fee policy, or charge the customer fee again; review the original order policy snapshot and the gross/commission/net ledger. Provider fees, taxes and business costs remain separate accounting and reconciliation items.

## Refund policy

New customer cancellations always use the original sources, including split wallet/gateway payments; older clients sending a wallet preference are safely routed to original sources. Eligible wallet spend returns only to the wallet; captured UPI/net-banking/card payments go through the existing Razorpay source refund mechanism against the original captured payment ID. Existing eligible cancellation fee/cutoff rules are unchanged. Kitchen cancellations and delayed/late-payment refunds have no extra user fee under existing policy. Overdue cancellations no longer convert a captured gateway payment into wallet credit; ambiguous, multiple, unsupported or already partially refunded receipts are held for admin review instead of sending a speculative refund. Previous credits and historical records are not rewritten. Customers are not asked for a new bank/UPI account for original-source refunds.

## Activation and controlled rollout (owner action)

Regular Razorpay Payment Gateway and RazorpayX Payouts are separate capabilities. Before any live bank or UPI transfer:

- Confirm RazorpayX approval, supported business/funding account, partner onboarding/beneficiary verification, sufficient balance, permitted payout modes, current fees, limits and any required provider approvals.
- Verify provider payout API IP allowlisting. Vercel egress may require an approved static-egress arrangement; confirm before spending or changing hosting settings. Do not disable allowlisting.
- Securely configure server-only `RAZORPAYX_KEY_ID`, `RAZORPAYX_KEY_SECRET`, `RAZORPAYX_ACCOUNT_NUMBER`, and an operator-approved maximum single transfer in integer paise `RAZORPAYX_MAX_PAYOUT_PAISE`. Do not reuse ordinary gateway credentials without verifying that they have the necessary payout permissions. Never disclose secrets in chat or browser code.
- Keep `RAZORPAYX_PAYOUTS_ENABLED` unset or false until the isolated database and sandbox/provider checks pass. The app deliberately requires live-configured payout credentials and explicit true before a financial submission. The mock tests need no real keys; separate provider sandbox acceptance is required.
- Review the additive Prisma migration in an isolated database, take backups and verify deployment/rollback procedure. Production Vercel build script runs migrations when VERCEL_ENV=production; **do not merge to main before approval**.
- Verify recipient ownership in RazorpayX; compare the exact payout reference, amount, currency and destination to registered beneficiary. Confirm bank funding and operator checks prior to activating.
- Enable transfer switch only after approval, then run separately authorized controlled real transaction and reconcile with provider plus bank statement. Never interpret a processed provider status as independent bank statement proof.
- If a request is stuck after a timeout, find the reference (payout UUID without hyphens) in RazorpayX. Attach its existing payout ID in Paustik and check status. Do not send a second transfer even if the provider receipt is temporarily missing.
- Confirm scheduled cleanup execution and its interval in the authorized deployment dashboard. Status refresh is GET-only and no cron sends payouts.

## Regression acceptance for Azir

| Scenario | Expected |
|---|---|
| Customer, disabled/unapproved partner tries register or request | Denied; no provider call |
| Approved partner registers bank and UPI | Only masked label returned, each destination separately selectable |
| Invalid account/IFSC/UPI, mismatched account confirmation | Rejected; no payout |
| Past-week delivered captured settled order, current-week order | Only previous-week approved eligible amount requestable |
| Test, refunded, cancelled, duplicate/previously reserved earnings | Not eligible |
| Two requests / simultaneous approvals | One reservation / one submission intent; stable payout idempotency key |
| Destination changed after request | Approval blocked; decline and re-request |
| Admin approval before feature gate | Disabled; no provider submission |
| Successful provider response | Correct amount, destination and reference verified; ledger paid only for processed |
| Queued/processing/timeout | No duplicate transfer; earnings remain reserved |
| Failed/reversed payout | Reconcile confirmed provider state; restore only eligible earning entries |
| Provider receipt mismatch | Hold for reconciliation; no credit or second submission |
| Wallet-only, UPI/card, mixed, kitchen cancellation and overdue | Original-source refund, proper status and no duplicate wallet credit |
| Admin notification and partner history | In-app notification, role-specific hidden/private details, provider ID/UTR |
| Mobile, tablet, desktop and native Android, EN/HI/Odia | Legible inputs, no overlaps, correct action affordance; physical devices not yet tested |

## Provider documentation

- https://razorpay.com/docs/api/x/payouts — mandatory idempotency key, payout IP allowlisting and payout status retrieval.
- https://razorpay.com/docs/api/x/fund-accounts — bank/VPA destination registration.
- https://razorpay.com/docs/api/x/contacts — contact registration.
- https://razorpay.com/docs/errors/x/payout-status-details — provider state and status details.
- https://axisbank-docs.razorpay.com/payments/refunds — return to original payment method.

## Verification boundary

Base file blob hashes matched production commit for every modified existing project file (translation base was fetched again and aligned). Changes prepared on a local isolated branch only. Prisma validation/generation, TypeScript, changed-file ESLint and 400 automated tests including 11 new payout/refund tests passed. Local Next.js production-mode webpack build passed (dummy database URL, no production migration); tests use mocked HTTP and no provider transfer. No real-data migration, webhook or payment activation, production deploy, live payout/refund or receiving-bank confirmation was performed. Physical-device regression, concurrent database integration/reconciliation, business/beneficiary verification and provider sandbox test still required. The existing daily SEO audit and its separate patch are unaffected.
