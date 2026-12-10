const home = "https://paustik.in";

export function whatsappSupportReply(message: string) {
  const query = message.trim().normalize("NFKC").toLowerCase();
  if (/^(stop|unsubscribe|quit)$/.test(query)) return null;
  if (/\b(otp|password|cvv|pin|credit card|debit card)\b/.test(query)) {
    return `Keep passwords, payment details and handover codes private. For help with your account, visit ${home}/help.`;
  }
  if (/\b(human|support|complaint|cancel|refund|wrong)\b|शिकायत|रिफंड|ଅଭିଯୋଗ|ରିଫଣ୍ଡ/.test(query)) {
    return `For a person to help with an issue, open Help & support at ${home}/help. For an existing meal order, sign in and open ${home}/customer/orders.`;
  }
  if (/\b(track|where is|order status|my order)\b|ट्रैक|ସ୍ଥିତି/.test(query)) {
    return `For your latest delivery status, sign in to Paustik. Meal orders: ${home}/customer/orders. Local packages: ${home}/asap. School tiffins: ${home}/school-tiffins.`;
  }
  if (/\b(asap|parcel|package|small item|send food)\b|पार्सल|ପାର୍ସଲ/.test(query)) {
    return `Use Paustik ASAP Delivery to request pickup of packed food or one small item. See the pilot limits, price and request status at ${home}/asap.`;
  }
  if (/\b(scoofoo|scofu|school|tiffin)\b|स्कूल|टिफिन|ସ୍କୁଲ|ଟିଫିନ/.test(query)) {
    return `ScooFoo helps arrange home-packed tiffin delivery to participating school reception desks. Check school availability and booking details at ${home}/scoofoo.`;
  }
  if (/\b(subscribe|subscription|meal plan)\b|सब्सक्रिप्शन|ସଦସ୍ୟତା/.test(query)) {
    return `Compare participating Mother Kitchens and meal plans at ${home}/customer/dashboard?mode=subscription.`;
  }
  if (/\b(menu|browse|buy|order food|one-time|one time)\b|खाना|ମେନୁ/.test(query)) {
    return `Browse kitchens and available meals at ${home}/browse. The kitchen shows prices and availability for your location.`;
  }
  return `Hi, this is Paustik’s automated helper. Ask about meals, subscriptions, ScooFoo, ASAP packages, or tracking. For help from the Paustik team, go to ${home}/help.`;
}
