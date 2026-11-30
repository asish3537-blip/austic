# Paustik 2.0.0 website and Android testing update

This release combines the approved customer redesign from `paustik-v2-customer-ui` with compact date-first subscriptions, single-meal checkout, Indic typography and ScooFoo branding.

- One-time meals and subscriptions use separate routes and screen modes. Order again opens current single-meal menu review without copying price or quantity.
- Meal cards expose a compact View details dialog. Single-meal checkout opens separately with the chosen meal, date and servings.
- Subscription dates are selected before menus. Only selected days have expandable menu choices; each day allows one meal. Removing a date removes its meal from checkout. Three to seven days, stock and existing delivery checks remain required.
- The Android real-kitchen subscription screen follows the same date-first structure. Practice orders and connected Razorpay Test orders remain separate.
- Hindi and Odia use local script fonts with suitable line height and spacing. Latin branding stays in Paustik Sans.
- ScooFoo has a lunchbox/home symbol, a stronger wordmark and the existing school-tiffin video/image background with a contrast gradient. Reduced motion and video pause controls remain supported.
- `/install` shows web version 2.0.0 and signed Android testing version 2.0.0-test1. Main download links lead there. The prior 1.4.1 APK is retained as a separately labelled older release.
- QA APK: package `in.paustik.mobile`, version code 13, Test payments only. No PhonePe upload or review change is part of this release.

Physical-phone playback, installation and new native screen review still require user verification. No emulator or real payment was used.
