# Paustik workspace navigation QA — 21 December 2026

**Release status — In review.** The website candidate is on `review/paustik-workspace-navigation`, based on `2ec7781a40c97aba110e152ca603e06bf5a0295a`. The approved brief and worktree location were sent to the existing PC development chat. Production and the distributed Android APK were not changed.

## Changes

- Removed the floating Orders panel from Customer, Mother Kitchen and ASAP Delivery. Put the bottom navigation, help launcher and back-to-top control in the page flow so they leave room for content and links.
- Added Active orders to the notification bell alongside recent and unread updates. Order details show scheduled times in IST, order and payment states, and expandable tracking and stage photos for authorized participants. Weekly checkout remains in the orders flow. Riders can still open a pending offer and accept it on the job screen.
- Used shared color, spacing, touch-target and border styles for workspace controls. Shortened common actions, gave the back-to-top arrow a translated accessible name and corrected visible SCOFOO branding.
- Replaced the old customer dock’s recurring page refresh with focused notification requests. The closed bell skips order-destination lookups. Push events refresh the panel, tracking images load on demand and notification links do not prefetch private details.
- Set the standalone home-tiffin eligibility limit to 20 km in the booking candidate. The saved rider pickup-search radius is a different setting. The 15 km shown in the rider screenshot was the saved search radius and remains configurable. The live booking distance was not changed by this review.
- Kept the existing checkout, wallet, payouts, subscription data, database schema, backups and payment configuration. Testing used temporary practice records, with no real charge or dispatch.

## Results

| Check | Result |
| --- | --- |
| Automated regression suite | 320 passed, including notification rendering, Maps URL parsing, scheduled alerts, payment safeguards and the 20 km boundary. |
| Website build, TypeScript and changed-file lint | Passed. The service worker passed JavaScript syntax validation. |
| Customer dashboard and bell | Local Chromium practice session passed at 320, 360, 540, 768 and 1280 px. Checked the active tab, visible count, tracking destination, scheduled timestamp, and position of the bell panel, navigation and back-to-top control in English, Hindi and Odia and both themes. |
| Mother Kitchen and ASAP Delivery | Both practice dashboards returned successfully with the bell and in-flow navigation and with no floating Orders markup. A complete viewport and interactive journey check for both roles is pending. |
| Inbox and authorized tracking | 35 practice notifications paginated without duplicates. Unrelated and hidden cursors were rejected. Customer and kitchen saw the scoped practice order. An unrelated customer and unassigned rider received no active order data. An unrelated customer’s order detail request returned 404. |
| Notify Me, Renew Plan and Skip/Pause | Passed in isolated practice data. Checked opt-in and removal, one-time availability alert, renewal, cancellation cutoff, repeated requests and retained remaining meal days. |
| Rider offer and 50-minute reminder | Existing automated checks passed. Real-time push delivery, acceptance and ringtone behavior on a physical device have not been verified for this candidate. |
| Physical Android fresh install, native keyboard and foldable | Unverified. ADB reported no connected phone. Chromium viewport checks cover responsive web layout only. No candidate APK was uploaded or submitted. |
| Signed-in review in the reopened ChatGPT browser | The requested browser session was unavailable to this chat. The local Chromium checks used isolated practice data. |
| End-to-end Google Maps | URL and coordinate tests passed. A live recipient pin handoff and navigation on a phone are pending. |
| Full design and performance audit | The changed workspace surfaces were checked. Whole-site copy, visual parity across every workflow and production speed have not been certified. |

Weekly checkout was left in Razorpay Test Mode. A physical Android fresh install and practice checks for rider alerts, acceptance, and navigation remain release gates. Release remains on hold pending these device checks.
## Approval checklist

| # | Requirement | Evidence or remaining check |
| --- | --- | --- |
| 1 | Screenshot overlaps | The floating controls were removed or moved into page flow. Local customer viewport checks passed on the original candidate. |
| 2 | Floating Orders across all three roles | Removed. All three practice dashboards rendered without the floating Orders markup. |
| 3 | Orders in the bell | Active, recent and unread views are available. Practice counts, pagination and tracking destinations passed. |
| 4 | History, reorder, plan management, help and rider actions | Existing destinations and job controls remain. Renew and Skip/Pause passed against practice data. Physical rider acceptance is pending. |
| 5 | Customer button navigation | Home, Meals, Plans, Help and Website follow the supplied reference. My orders, Paustik Pay and Food shop remain in the menu. |
| 6 | Shared visual language | Common workspace surfaces, control sizing, icon layout and themes are in place. A whole-site and native screen-by-screen audit remains open. |
| 7 | Back-to-top and profile controls | The arrow and support launcher are in flow. The profile stays in the header. |
| 8 | Android layout | Browser checks included narrow and tablet widths and safe-area styling. Physical keyboard, foldable and Android layout checks remain open. |
| 9 | Tracking detail | Bell links open protected details with scheduled delivery time, payment status, actual order stages, available photos and role-appropriate information. Live road ETA and live recipient pin handoff were not verified. |
| 10 | Real-time rider alerts and ringtone | Existing paths retained. Reminder and rider logic passed automated checks. Popup, ringtone and Accept still need a practice run on a phone. |
| 11 | 20 km | The standalone home-tiffin booking rule passes at 20,000 metres and rejects distances above it. Rider pickup search retains its own setting. No production change. |
| 12 | Performance | Removed a recurring page refresh, reduced closed-bell query work, disabled private link prefetch and deferred evidence photos. Production timings and a whole-site image/cache audit remain open. |
| 13 | Languages and devices | English, Hindi and Odia in light and dark passed the original Chromium bell checks. Signed Android APK validation remains open. |
| 14 | Preserve development and data | No schema migration, live order, wallet, backup, payout or payment setting was changed. Checkout QA used practice data. |
| 15 | SCOFOO | Visible school-food brand and store web manifest use SCOFOO. Existing route URLs are preserved. |
| 16 | Regression and fresh install | The baseline full run passed 320 tests. This follow-up uses targeted checks for changed UI and related rules. Fresh install remains blocked because ADB detects no device. |
| 17 | Coordination | Original brief sent to the existing PC development thread. Follow-up uses the same dedicated local review branch. |

The final approval adds compact copy and progressive disclosure. The customer location is now one control with the saved area and availability. Kitchen cards put the avatar and name together, retain price, diet, rating and the illustrative photo label, and clearly mark browse-only kitchens. Tracking opens to its existing timeline from the notification detail. The copy changes apply to the touched screens. Whole-site copy and native Android parity remain unverified. Razorpay weekly checkout remains in Test Mode for practice. PhonePe submission remains gated on the physical practice test.
Follow-up QA passed 37 targeted tests, changed-file lint, TypeScript and the website preview build. Practice browser checks confirmed the delivery-location control and compact full-width kitchen cards at 360 px, the five customer navigation labels, scoped notification links, and role navigation markup. These checks used only synthetic records.