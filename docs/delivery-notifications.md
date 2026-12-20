# Delivery notifications and tracking

The rider shares GPS from an assigned job. The location endpoint accepts a fix only from the approved rider on their active assignment. For a delivery in progress, it compares the confirmed drop-off with the new fix. The rider must be within 300 metres after allowing for GPS accuracy. One nearby alert is recorded per order in the same transaction that saves the fix.

The customer inbox opens the existing order-specific tracking link. Foreground pages refresh on push and play a one-second bell when browser audio is available. Background device alerts use the notification sound and vibration settings of the browser or OS. Push payloads exclude names, contact details, coordinates and delivery codes.

The order owner can see a recent, consented rider position and delivery pin while tracking. The interactive map refreshes the rider marker on the existing 15-second read interval. Basemap requests fetch map tiles. Paustik does not send an order identifier, address string, live pin coordinates or delivery code to the tile service. The pins are drawn in the browser. GPS and straight-line distance do not estimate road ETA.

Partner calls to a customer require active assignment and customer permission for that order. Customer requests to call the kitchen require kitchen approval. Paustik shows a Call action and does not print the number. The phone dialler receives the number after it has been approved for sharing. Masked calling would require a relay service.

Cooking notes are available to the kitchen. Delivery instructions go to the assigned rider. The kitchen can send a note to the customer. Customers can send two notes per order. Keep payment details, contact details and delivery codes in their dedicated flows.

Rider reminder eligibility starts 50 minutes before the agreed delivery. The scheduler must run frequently enough for the desired tolerance. The reminder is recorded once and pending pushes can retry before the delivery time. Practice fixtures validate the boundary and retry without triggering the production courier queue. A delivery to a locked test phone requires an isolated environment with its own push subscription.
