# Positive Pay test foundation — 16 December 2026

**Review draft only.** Base: `06b25d57f9912a4c05abdeba542d6b45a521433e`, the Vercel-ready production commit found for paustik.in. The older draft PR #5 stays untouched. No production migration, deployment, APK replacement, real payment, or payout was performed.

## What is implemented

- Shared test-only server routes for website and native Android: customer funding/capture/reconciliation/full unused top-up refund; partner withdrawal simulation; admin test minimums and earning-rate settings.
- A separate Positive Pay test-cash namespace in the existing `WalletLedgerEntry` ledger. Legacy promotional credits and automatic checkout spending exclude this namespace. Existing `Earning` and `Payout` records are reused for simulated partner reservations. New additive tables store integer-paise test top-up receipts, test policy and unique order point awards. Legacy decimal INR columns are adapted exactly at the boundary; no destructive migration.
- Unique top-up/provider IDs, signed capture webhooks, server-side capture amount/order/currency/status verification, transaction-scoped advisory locking and unique ledger references. Full unused test top-up refunds reserve the balance before a provider call, retry with the same refund key, and release only verified failed refunds.
- Test withdrawal minimum is unset by default, separately configurable for mothers and riders. A zero fee and **dummy destination only** are used for simulator tests. Duplicate requests and concurrent requests reserve once; a simulated failure/reversal restores the balance by status exactly once. No actual bank/UPI verification, payout creation, UTR, or transfer is claimed. Legacy payout history causes a fail-closed review.
- Points award once for an eligible completed order backed by recorded captured Razorpay Test gateway payments, excluding lifecycle fixtures/manual/promo credit and assuming delivery cost is deducted from gateway collected value. The configured Test rate and eligible paise are snapshotted. Exact 100 points = ₹1 conversion and delivery-only cap plus source-aware refund arithmetic exist as pure helpers; redemption and mixed payments are **not connected to the legacy checkout** pending source accounting and refund-path migration.
- Web and native screens have localized English/Hindi/Odia test labels. Native Test build is a distinct debug package with a separately supplied HTTPS origin, never paustik.in. Release build hides these screens.

## Run locally (no production credentials)

1. Create a **new, disposable localhost PostgreSQL database** named `paustik_positive_pay_test`. Never point these steps at a production database.
2. Install with `pnpm install --frozen-lockfile`. Set `DATABASE_URL` for the disposable database, `PAUSTIK_LOCAL_POSTGRES=true` and `PAUSTIK_POSITIVE_PAY_TEST_ENABLED=true`. Keep NODE_ENV development/test and VERCEL_ENV unset. The server deliberately fails closed on production/Vercel/non-local databases or live checkout keys.
3. `pnpm db:generate` and `pnpm db:migrate:deploy`. For automated tests, `node --import tsx --test tests/positive-pay-rules.test.ts tests/positive-pay-db.test.ts`. The latter creates synthetic fixture partners/earnings and mocks all gateway calls; it is opt-in.
4. Run `pnpm dev`; use new local-only test accounts. Sign in as admin and navigate Earnings → Positive Pay · Test configuration. Enter test minimums; no live minimum is inferred. For real gateway **Test Mode only**, configure the existing dedicated `RAZORPAY_PILOT_KEY_ID`, `RAZORPAY_PILOT_KEY_SECRET`, `RAZORPAY_PILOT_WEBHOOK_SECRET` on this isolated server, set a signed Test capture webhook to the new Positive Pay test endpoint through a securely configured HTTPS staging proxy, and never paste secrets into source or chat.
5. Customer: open wallet, add Test money and verify history. Mother/rider: open earnings and review simulated withdrawal. Admin: exercise simulated paid/failure/reversal events. Partner availability comes only from recorded AVAILABLE ledger entries, not estimates.
6. Android: with SDK/Gradle installed, use `PAUSTIK_POSITIVE_PAY_TEST_ORIGIN` for the isolated, HTTPS development server, then build `assemblePositivePayTest` from the existing Android project. No browser redirect or production host override. The distinct app ID suffix protects the installed production APK. Use same synthetic account as web.

## QA evidence (local 16 Dec)

All 26 schema migrations applied on disposable PostgreSQL 17.12 (24 existing + 2 additive). Real DB integration tested with **mocked provider** network responses; no real funds. Values below are INR, converted from integer-paise assertions.

| Case | Opening | Closing | Evidence |
|---|---:|---:|---|
| Customer ₹100 capture twice, duplicate signed webhook | ₹0 | ₹100 | Single unique credit, invalid signature rejected; legacy balance stayed ₹0 |
| Customer unused top-up refund pending and processed | ₹100 | ₹0 | Debit reserved, one provider refund call despite retries |
| Customer unused refund failure twice | ₹100 | ₹100 | Balance ₹0 while pending; exactly one release |
| Completed eligible captured Test-order fixture; ₹100 eligible at 2 points/₹ | 0 points | 200 points | Two concurrent award calls, one unique award |
| Mother bank / rider UPI, each 0.01 below minimum | ₹250 | ₹250 | Rejected ₹99.99, fixture minimum ₹100 |
| Each exactly minimum, duplicated | ₹250 | ₹150 | Same payout ID, only one ₹100 reserve |
| Each amount above available | ₹250 | ₹250 | Rejected ₹250.01 |
| Each simulated failure twice | ₹150 | ₹250 | Exactly one release |
| Each simultaneous ₹150 requests | ₹250 | ₹100 | Only one reservation succeeds |
| Each paid then reversed twice + stale paid event | ₹100 | ₹250 | Reversal restores once, old event cannot debit again |

Pure arithmetic mixed quote: ₹120 meals + ₹30 delivery; 3,000 points applied (₹30 cap), ₹50 test wallet, ₹70 gateway. Partial/full refund allocations monotonic/capped; proposed deterministic policy returns gateway first then wallet then redeemed points. This is **not** a checkout/refund integration test.

TypeScript passes; changed-file ESLint passes for new TypeScript modules, routes and tests. Existing broad suite has one failing unchanged test `tests/kitchen-shop-story.test.tsx` (expects mango-pickle illustration null; current baseline returns asset). Opt-in DB test is separate from default suite. Native assets regenerated; Android compilation, installed app, UI rendering, provider Test mode end-to-end, current production checkout and role/ASAP/website regression are unverified.

## Release blockers and definitions of done

- [ ] Reconcile with any uncommitted PC work and finalize minimums and points rate, policy, fees, eligible orders, refunds and adjustment rules.
- [ ] Confirm wallet/stored-value marketplace design with payment provider and qualified Indian payments/compliance review. Customer top-up refunds only to original provider source; never customer-to-partner cash-outs.
- [ ] Configure a separately verified RazorpayX payout test setup, verified partner-owned fund account IDs (bank/IFSC and UPI), fresh verification for changes, masked snapshot and UTR. Use provider-side token/reference storage; if retaining sensitive details, encrypt with managed keys and strict access controls. Keep payout keys, webhook secret and funding account separate from checkout. No secrets in source/client.
- [ ] Build settled earnings posting for actual delivered, reconciled orders/ASAP jobs, adjust reversals and legacy payouts; never withdraw estimates. Persist integer paise source allocations, reserves and provider reconciliation/outbox. Handle insufficient funds, timeouts and out-of-order signed events.
- [ ] Integrate points and cash with both actual one-time and subscription quote/confirm paths + product/bulk paths. Require new quote if balance or pricing changes. Cap points after delivery coupons; record per-order points/cash/gateway source split and original source refund rules. Migrate the existing cancellation, kitchen cancellation and overdue paths before allowing new wallet spending.
- [ ] Test real Test Mode enrollment, top-up ₹100 on a physical Android and desktop, mixed/partial/full refunds, partner sandbox bank and UPI payout status/UTR, masked destinations, verification, duplicate requests, failure/reversal, opening/closing ledger reconciliation. Run authenticated browser + Android UI parity for EN/HI/OR, account navigation, checkout paths, reorder/help, ASAP ring and accept/deny, pickup/delivery codes and photos, APK/update link. Build a signed release only after approvals. Keep production unchanged until these pass.

Provider references:
- Razorpay refund idempotency: https://github.com/razorpay/markdown-docs/blob/master/api/refunds/normal-refunds-idempotent.md
- RazorpayX test mode: https://github.com/razorpay/markdown-docs/blob/master/x/dashboard/test-mode.md
- RazorpayX payout verification best practices: https://github.com/razorpay/markdown-docs/blob/master/x/payouts/best-practices.md
- RBI PPI directions: https://www.rbi.org.in/scripts/FS_Notification.aspx?Id=12156&Mode=0&fn=9
