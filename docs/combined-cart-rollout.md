# Combined cart checkout — internal catalogue and pricing foundation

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

## Remaining release gates
1. The internal catalogue resolver is implemented and isolated-tested. Wire it
   to quote and confirmation, revalidate all on confirmation, and reject changed
   quotes. Lock stock, requests, wallet and
   coupon in consistent order, allocate once; idempotent quote/receipt.
2. Create one Order per delivery group with multi-line OrderItems. Preserve
   each product request and meal stock relationship; the current ProductRequest
   unique order relation needs an additive migration/backward compatibility.
   Preserve legacy subscription and COD paths and all existing data.
3. Add generic combined payment entity and capture allocation. Do not use a
   synthetic subscription or charge each line. One Pay total action is primary;
   separate payment by delivery group is secondary only when multiple groups.
   Prevent overlapping payment attempts, duplicate captures and stale quotes.
   Handle wallet-only, failed, expired, retried and late capture plus refunds,
   coin/coupon allocations, partial reversal, idempotent verified webhooks.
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
