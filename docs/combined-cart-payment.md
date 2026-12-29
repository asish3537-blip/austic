# Combined cart payment — next release contract (Paustik internal use only)

## Customer-approved behavior
- One checkout and one payment for all newly selected cart items, irrespective of kitchen, date, delivery slot, or meal/Pantry type. A meal plan contributes all selected days to that checkout. The customer platform charge is calculated once on the total food value, capped at 900 paise.
- Fulfilment is independent of the payment: group only eligible same-kitchen, same recipient/address and same confirmed instant. Separate dates/slots remain separate deliveries. Pantry products may join a meal slot only when stock, preparation, shelf life and customer/kitchen consent permit. No silent post-payment price or delivery promise change.
- Apply the strict >300/>500 food-value discount tiers to the entire checkout, once to applicable delivery fees, with separate kitchen/Paustik funding and no duplicate surcharge per actual group. Grouped meal and plan daily cap remains 1900 paise; ordinary single meal retains the approved distance bands. No unsafe default address or guessed distance.
- Existing paid orders, pending individual payment intent, and legacy subscriptions retain their snapshots; they cannot be silently combined into a new gateway intent. For freshly reserved combined orders, do not show individual payment actions.

## Implementation boundary
The delivery-pricing hotfix aligns the address selection and enables explicit re-pinning without changing historic coordinates. It fixes grouped meal estimates, and the existing pricing engine now allocates one capped platform fee across a weekly quote's orders. It does not yet implement cross-group payment aggregation.

Implement a generic checkout/payment aggregate independent of Subscription (do not create synthetic meal plans). One immutable quote binds owned saved-address IDs, kitchen and line IDs, quantity, published terms, exact slots, fee version, delivery distance, coupon, and wallet selection. Server verifies and atomically reserves all inventory and wallet credit with a single checkout receipt, then creates one payment allocation per resulting order. One aggregate pending gateway intent uses the existing verified manual-capture pattern, signed callback and provider lookup. Store stable receipt and provider order/payment reference exactly once, with idempotency and reconciliation for ambiguous outcomes. Never allow the individual order or weekly route to pay a payment allocated to this aggregate. All wallet-only allocations capture atomically without a provider call.

A paid aggregate fans out into existing independent kitchen and rider fulfilment scheduling. Cancellation and source refunds are per original allocation, under lock, bounded by the confirmed capture, with duplicate/late handling. A changed unpaid cart must release or supersede reservations only when prior provider intent cannot still capture. Reconcile the aggregate with actual fee, rental/platform revenue, rider gross, kitchen contribution, wallet liabilities and refunds.

## Release gates
- Quote ₹55/₹99 at historical 20 km and corrected nearby coordinate; default/newest consistent, cross-account denial, old order coordinate immutable.
- Same kitchen/slot multi-line; same kitchen different slots/days; multiple kitchens; multiple addresses; Pantry mixed with meal and weekly dates; inventory/expiry/availability checks; no price increase when rescheduling.
- Multiple delivery groups: one aggregate quote and one provider order; platform fee <=900 paise, allocated in integer paise, no per-group duplicate fee. Verify >300 and >500 discounts on combined food total.
- Wallet-only and split; concurrent reservation and payment retries; duplicate capture, rejected/late capture, expired quote, cancellation and partial source refunds against actual provider receipt; no negative balances.
- Isolated real PostgreSQL, simulated provider and separately actual Razorpay Test Mode capture/refund, signed webhook and authenticated customer/kitchen/rider/admin UI. Verify production migration history and restore prior to deployment. RazorpayX disabled; PhonePe build 28 unchanged.
