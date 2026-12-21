# Weekly meal plan regression review — 2026-12-21

Baseline: deployed release commit `003f692ced0771564ea4792c1b3690df2d05402b`.

## Changes

- Combined weekly gateway receipts now notify the customer and kitchen for each paid meal and dispatch eligible courier offers only after the payment transaction commits. Superseded or closed allocations are never dispatched.
- Active meal plans remain accessible even when more than four plans exist; dates render as date elements and grouped payment links no longer point to absent checkout cards.
- Manual meal plans close when every meal is delivered, failed or cancelled. All-cancelled plans are cancelled; other terminal plans expire. No automatic renewal or recurring charge is introduced.
- A customer cancellation closes uncollected accepted delivery jobs and informs the assigned rider.
- Regression tests cover three distinct meal dates, the payment deadline, amount matching, repeat receipt idempotency, three-day allocation, checkout reuse, cancellation replacement, test/live separation and plan closure.
- Updated stale Node SSR test fixtures to reflect the current catalog dialog and asynchronous pilot page. These tests verify rendered markup, not browser interaction.

## Validation

- Full automated suite: 306 passed, 0 failed (Node with tsx import).
- TypeScript verification passed. The earlier baseline production build passed; final deployment build must be checked against its own commit.
- Automated payment and database fixtures are mocked and do not charge a real payment method.
- No schema migration, credentials, production database changes or live bank payout was performed during development.

## Remaining acceptance work

Use an isolated preview/test workspace. Verify three available future meal days in the same period, submit one combined test payment, confirm three separate paid orders and three applicable courier offers, cancel one eligible day and reconcile the refund without affecting the others. Verify handover, earnings, payout settlement, notification delivery to actual devices and expiry/cron execution. Validate paused/unavailable kitchen and courier, failed payment, authentication/role access, and late receipt scenarios before approving a production release.

This pilot uses manual renewal. Automatic subscription billing is not implemented by design.
