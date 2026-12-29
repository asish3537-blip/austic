# Combined cart checkout — internal quote, payment and pricing foundation

Approved grouping: one actual delivery per kitchen ID, saved customer address ID
and exact scheduled delivery instant. Different kitchens, addresses or instants
retain separate delivery groups. This change is intentionally not wired to the
production cart, quote API, checkout, APK or settlement flow.

The pricing foundation accepts **server-resolved** lines only. It groups
canonically, applies the existing configured fee once, uses the shared meal
fare for mixed meal/product groups, retains the product-only rule, applies a
platform fee once per delivery, and applies PR #151's nearest-rupee display
once per group, transferring the exact rounding difference to itemized delivery
without changing the total. Confirm mixed-group kitchen contribution and product capacity
policy before launch. The first-order offer is not duplicated across groups.
Coupon/coin and wallet eligibility must be determined and verified on the server;
the module only allocates the already validated rupee values in whole paise.

## Phase two: server catalogue resolution (internal only)
`lib/combined-cart-catalog.ts` resolves real meal, plan and product selections
from the isolated database. It validates customer-owned addresses, kitchen and
courier eligibility, stock across address groups, plan dates and product request
versions/terms. It produces a canonical fingerprint; no stock, order, payment,
or wallet state is modified. The PostgreSQL regression covers a mixed meal and
product delivery, a 3-day plan sharing one slot, changed terms, forged prices,
foreign addresses, duplicate selections, and stock preservation. Production
confirmation must still lock and revalidate all relevant records.

## Phase three: internal persisted quote and funding/refund contracts
- `lib/combined-cart-quote.ts` creates a tagged, five-minute quote with
  customer-scoped normalized input, authoritative catalogue fingerprint,
  dispatch policy, first-order eligibility, coupon/coins and available wallet
  funds. Verification re-resolves every value inside the caller's transaction;
  changed ownership, expiry, eligibility, stock, price or funds fail closed.
  It uses the same customer advisory lock and existing quote table, but does
  not reserve stock, redeem a coupon, debit money or create an order.
- `lib/combined-cart-payment.ts` derives one total payment or a selected
  delivery payment from stored funding groups. It rejects unbalanced paise,
  pending/duplicate obligations and mismatched captured receipt evidence.
  The per-group source-refund calculation is bounded by the allocation;
  the actual provider evidence must be verified by a server-side adapter.
  These are internal pure functions, not a durable payment service,
  provider integration, wallet debit or refund execution.
- Existing subscription preview SSR test now asserts the copy already in
  production, retaining the no-booking/no-payment and disabled-next checks.
  Test-only Node SSR hooks bridge real Next exports and CSS class names;
  they are not part of the app runtime.

### Isolated regression on 29 December 2026
Tested against main `f23a50c0fbfd2eb165a2f9e5c7beea40bbef8dd2`
plus this draft, a disposable loopback PostgreSQL database, no production
credentials and denied external network during application tests. All
existing migrations applied to the disposable database.
- 446 TypeScript unit tests passed (includes seven combined-payment tests,
  rerun after the final payment validation adjustment).
- 99 JSX/SSR/script tests passed with the test-only Node preload.
- 6 real PostgreSQL integration tests passed, including combined catalogue
  and quote, existing wallet concurrency, signed weekly webhook/refund,
  payout and address-security regression.
- TypeScript, focused lint and the isolated Next.js production build passed.
  Payment evidence is synthetic and no
  actual Razorpay or Resend delivery was attempted.
- UI test preload:
  `NODE_OPTIONS="--import=./scripts/test-support/node-ssr-hooks.mjs" pnpm exec tsx --test tests/*.test.tsx tests/*.test.mjs scripts/customer-kitchen-journey.test.tsx`
- Unit test command: `pnpm exec tsx --test tests/*.test.ts`.
  Integration command: `pnpm exec tsx --test tests/*.integration.mjs tests/wallet-postgres.integration.ts`
  with the exact disposable DB URL used in the integration guards,
  `PAUSTIK_LOCAL_POSTGRES=true`, `NODE_ENV=test`, and no Vercel/real provider environment.

## Remaining release gates — no merge/deployment yet
1. Expose the quote/confirm route safely and wire the catalogue resolver and
   quote verifier to a SERIALIZABLE confirmation which reserves stock,
   requests and wallet/discount funds atomically. Lock stock, requests,
   wallet and coupon in consistent order, allocate once; idempotent
   quote/receipt. Add overlapping and expired checkout integration tests.
2. Create one Order per delivery group with multi-line OrderItems. Preserve
   each product request and meal stock relationship; the current ProductRequest
   unique order relation needs an additive migration/backward compatibility.
   Preserve legacy subscription and COD paths and all existing data.
3. Add generic combined payment entity and capture allocation. Do not use a
   synthetic subscription or charge each line. One Pay total action is primary;
   separate payment by delivery group is secondary only when multiple groups.
   Persist unique attempts, claimed groups, provider order/payment/refund
   identities and atomic capture/reversal entries; prevent overlapping
   attempts and reuse across carts. Handle wallet-only, failed, expired,
   retried and late capture plus refunds, coin/coupon allocations, partial
   reversal and idempotent verified webhooks. The pure contracts above
   must be wired under these durable locks, including cumulative refund
   caps, one refund intent per allocation and confirmed-provider receipt
   reconciliation. Run real gateway test-mode E2E using test credentials
   (not supplied in this isolated run).
4. Verify kitchen and rider payout snapshots, 5% post-delivery commission,
   stock restore, rider offer/OTP and delivery state transitions, multi-item
   receipts and notifications, customer history and admin reconciliation.
5. Update cart, checkout and localized Android/web presentation together;
   test mobile/tablet/desktop and EN/HI/OD. Primary action is Pay total for
   matching groups, with no separate reserve screen for a single delivery;
   reservation/stock protection remains internal.
6. Full isolated DB and payment-provider test regression, no production data
   or real charges. Only then review, merge, deploy API/web, verify production
   read-only, sign APK with original key, verify clean-install and upgrade,
   then publish website APK. PhonePe listing stays unchanged.

Do not merge as a completed combined checkout or enable this as a live quote.
