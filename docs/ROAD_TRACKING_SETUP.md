# Paustik road tracking rollout (January 2027)

No external Maps API is enabled automatically. Keep the current authenticated,
consented GPS pin tracking and order status working even with no Maps keys.

## Pilot choice: no-charge Google Maps Embed API

Enable Maps Embed API in the Paustik Google Cloud project, restrict its browser
API key to that API and the exact Paustik HTTPS production and QA referrers,
and set `NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY` in the selected Vercel environment.
Build/redeploy the selected environment. The recipient can opt into displaying
the road directions and provider-calculated travel estimate inside the app.
Google calls this SKU unlimited/no charge in its India price list; Cloud
project and billing setup are still required. Do not enable other APIs on this key.

## Optional traffic-aware route and first-party-style ETA card

Enable Maps JavaScript API and Routes API, create a separate website-referrer
restricted key limited to those two APIs, and set
`NEXT_PUBLIC_GOOGLE_MAPS_JS_API_KEY` in the selected environment. The value is a
public browser key by design: never place an unrestricted or server-only key here.
Use exact preview host/referrers rather than broad wildcard domains. Set Google
Cloud per-API quotas and billing alerts before turning this on; alerts alone are
not a spending cap. Enable the traffic mode only after an authorized pilot
verifies pricing, quota, permissions and results. If both keys are present,
the lower-cost embed and traffic-aware mode are separate choices.

The traffic mode requests a road path, distance and traffic-aware duration from
Google, draws the route on a Google map, and refreshes at most once every 90s per
open view. No route response is persisted, no route request on a hidden page,
no guessed ETA in case of failure, and an estimate expires after 120s. Existing
fresh-GPS checks, leg authorization and multi-order privacy limits remain in
force. Route requests occur only after the viewer chooses Google directions.

Official docs:
- https://developers.google.com/maps/documentation/embed/get-api-key
- https://developers.google.com/maps/documentation/javascript/routes/traffic-options
- https://developers.google.com/maps/billing-and-pricing/pricing-india
- https://developers.google.com/maps/documentation/routes/policies

## Test before activation
1. Use only authorized QA identities, with a separately scoped test order.
2. Verify kitchen pickup view while rider is travelling to pickup; customer
   cannot see exact rider location yet. Verify consent revoke and stale GPS hide
   the route. After pickup and departure from the kitchen, verify customer route
   and rider route, and kitchen no longer receives the position.
3. Verify route polyline, provider-attributed road distance, ETA timestamp,
   error/offline handling, no route computed on background/polling-only screens,
   and no location leak across different recipients.
4. Check WebView on an actual Android phone in all roles. Existing browser-based
   GPS does not promise background tracking; keep app visible during the route.
5. Measure actual load, update latency, API billable events and DB load during
   pilot. The default OSM community tile server is best effort, not a production
   SLA; configure a licensed production tile provider or own infrastructure via
   NEXT_PUBLIC_TRACKING_TILES when high-volume use demands it.
