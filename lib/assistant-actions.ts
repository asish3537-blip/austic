import { ASAP_MAX_KM } from "@/lib/asap-rules";
import type { HelpLink, HelpRole } from "@/lib/assistant-guides";

type Language = "en" | "hi" | "or";
type Action = { reply: Record<Language, string>; links: HelpLink[] };

const download: HelpLink = { label: "Open Paustik downloads", href: "/install" };
const signIn: HelpLink = { label: "Sign in to Paustik", href: "/sign-in" };
const join: HelpLink = { label: "Create delivery account", href: "/join/delivery" };
const profile: HelpLink = { label: "Open profile settings", href: "/account/settings#profile" };
const deliveryArea: HelpLink = { label: "Set delivery area and GPS", href: "/account/settings#delivery-preferences" };
const customerAddress: HelpLink = { label: "Set delivery address and map pin", href: "/account/settings#delivery-address" };
const guide: HelpLink = { label: "Open the delivery guide", href: "/delivery-guide" };

const installHelp: Action = {
  reply: {
    en: "Open Paustik downloads below. On Android, choose the APK download or install the app from the browser when that option appears. Follow the prompts on your device.",
    hi: "नीचे Paustik डाउनलोड खोलें। Android पर APK डाउनलोड चुनें या विकल्प दिखने पर ब्राउज़र से ऐप इंस्टॉल करें। अपने डिवाइस के निर्देशों का पालन करें।",
    or: "ତଳେ Paustik ଡାଉନଲୋଡ୍ ଖୋଲନ୍ତୁ। Android ରେ APK ଡାଉନଲୋଡ୍ ବାଛନ୍ତୁ କିମ୍ବା ବିକଳ୍ପ ଦିଶିଲେ ବ୍ରାଉଜରରୁ ଆପ୍ ଇନଷ୍ଟଲ୍ କରନ୍ତୁ।",
  },
  links: [download],
};

const courierSetup: Action = {
  reply: {
    en: "1. Open Create delivery account.\n2. Enter your contact details, city, and vehicle type. Verify your account as prompted.\n3. Wait for Paustik’s partner approval.\n4. Sign in, check your profile, and open Settings → Your delivery area. Use GPS to set your pickup area, or choose a listed area. Go online when you are ready to accept jobs.\nAlready have a delivery account? Sign in with that account instead of applying again.",
    hi: "1. डिलीवरी खाता बनाएँ खोलें।\n2. संपर्क विवरण, शहर और वाहन का प्रकार भरें। निर्देश मिलने पर खाता सत्यापित करें।\n3. Paustik की मंज़ूरी की प्रतीक्षा करें।\n4. साइन इन करके प्रोफ़ाइल देखें और सेटिंग्स में अपना डिलीवरी क्षेत्र चुनें। GPS या सूची का उपयोग करें। काम के लिए तैयार हों तो ऑनलाइन जाएँ।\nपहले से डिलीवरी खाता है तो उसी से साइन इन करें।",
    or: "୧. ଡେଲିଭରି ଆକାଉଣ୍ଟ ତିଆରି କରନ୍ତୁ।\n୨. ଯୋଗାଯୋଗ ତଥ୍ୟ, ସହର ଓ ଗାଡ଼ିର ପ୍ରକାର ଦିଅନ୍ତୁ। ନିର୍ଦ୍ଦେଶ ଅନୁସାରେ ଆକାଉଣ୍ଟ ଯାଞ୍ଚ କରନ୍ତୁ।\n୩. Paustik ଅନୁମୋଦନ ପାଇଁ ଅପେକ୍ଷା କରନ୍ତୁ।\n୪. ସାଇନ୍ ଇନ୍ କରି ପ୍ରୋଫାଇଲ୍ ଯାଞ୍ଚ କରନ୍ତୁ। ସେଟିଂସ୍‌ରେ GPS ବା ତାଲିକାରୁ ଡେଲିଭରି ଅଞ୍ଚଳ ବାଛନ୍ତୁ। କାମ ପାଇଁ ପ୍ରସ୍ତୁତ ହେଲେ ଅନଲାଇନ୍ ଯାଆନ୍ତୁ।",
  },
  links: [join, signIn, guide, download],
};

const courierSettings: Action = {
  reply: {
    en: "Open Profile settings to check your details. Under Settings → Your delivery area, choose Use current GPS or select a pickup area from the list. Confirm your radius and capacity, then go online when you’re ready for jobs. Keep the app open during an active delivery and enable location sharing only when you need it.",
    hi: "प्रोफ़ाइल सेटिंग्स में अपने विवरण देखें। सेटिंग्स → आपका डिलीवरी क्षेत्र में GPS इस्तेमाल करें या सूची से पिकअप क्षेत्र चुनें। अपनी दूरी और क्षमता जाँचें, फिर तैयार हों तो ऑनलाइन जाएँ।",
    or: "ପ୍ରୋଫାଇଲ୍ ସେଟିଂସ୍‌ରେ ତଥ୍ୟ ଯାଞ୍ଚ କରନ୍ତୁ। ଡେଲିଭରି ଅଞ୍ଚଳରେ GPS ବ୍ୟବହାର କରନ୍ତୁ କିମ୍ବା ତାଲିକାରୁ ଅଞ୍ଚଳ ବାଛନ୍ତୁ। ଦୂରତା ଓ କ୍ଷମତା ଯାଞ୍ଚ କରି ପ୍ରସ୍ତୁତ ହେଲେ ଅନଲାଇନ୍ ଯାଆନ୍ତୁ।",
  },
  links: [profile, deliveryArea, guide],
};

const locationHelp: Action = {
  reply: {
    en: "Open Settings → Delivery location and enter your delivery address, city, and postal PIN. Choose Use my location while you are at the drop-off spot, review the map pin and address, then save. The pin helps check local delivery coverage and guides your assigned rider.",
    hi: "सेटिंग्स → डिलीवरी स्थान खोलें। पता, शहर और PIN दर्ज करें। डिलीवरी वाले स्थान पर मेरा स्थान इस्तेमाल करें चुनें, मैप पिन और पता जाँचें, फिर सेव करें।",
    or: "ସେଟିଂସ୍‌ରେ ଡେଲିଭରି ସ୍ଥାନ ଖୋଲନ୍ତୁ। ଠିକଣା, ସହର ଓ ପିନ୍ କୋଡ୍ ଦିଅନ୍ତୁ। ଡେଲିଭରି ସ୍ଥାନରେ ନିଜ ଲୋକେସନ୍ ବ୍ୟବହାର କରନ୍ତୁ, ମ୍ୟାପ୍ ପିନ୍ ଯାଞ୍ଚ କରି ସେଭ୍ କରନ୍ତୁ।",
  },
  links: [customerAddress, profile],
};

const profileHelp: Action = {
  reply: {
    en: "Open Profile settings, review your contact details and save your changes. For a delivery pin or pickup area, use the location section for your account role.",
    hi: "प्रोफ़ाइल सेटिंग्स खोलें, अपना विवरण जाँचें और बदलाव सेव करें। डिलीवरी पिन या पिकअप क्षेत्र के लिए अपने खाते का स्थान अनुभाग खोलें।",
    or: "ପ୍ରୋଫାଇଲ୍ ସେଟିଂସ୍ ଖୋଲି ନିଜ ତଥ୍ୟ ଯାଞ୍ଚ କରନ୍ତୁ ଓ ସେଭ୍ କରନ୍ତୁ। ଡେଲିଭରି ପିନ୍ ବା ପିକଅପ୍ ଅଞ୍ଚଳ ପାଇଁ ଆପଣଙ୍କ ଆକାଉଣ୍ଟର ସ୍ଥାନ ବିଭାଗ ବ୍ୟବହାର କରନ୍ତୁ।",
  },
  links: [profile],
};

const signInFirst: Action = {
  reply: {
    en: "Sign in to your existing Paustik account first. Then open Profile → Settings to update your profile or the delivery location for your account.",
    hi: "पहले अपने मौजूदा Paustik खाते में साइन इन करें। फिर प्रोफ़ाइल → सेटिंग्स में विवरण या डिलीवरी स्थान अपडेट करें।",
    or: "ପ୍ରଥମେ Paustik ଆକାଉଣ୍ଟରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ। ତା'ପରେ ପ୍ରୋଫାଇଲ୍ → ସେଟିଂସ୍‌ରେ ତଥ୍ୟ ବା ଡେଲିଭରି ସ୍ଥାନ ଅପଡେଟ୍ କରନ୍ତୁ।",
  },
  links: [signIn],
};

export function assistantAction(question: string, role: HelpRole, language: Language) {
  const topic = question.toLowerCase();
  const courier = /delivery (partner|account|agent)|courier|rider|become a deliver|डिलीवरी (पार्टनर|खाता)|ଡେଲିଭରି (ପାର୍ଟନର|ଆକାଉଣ୍ଟ)/i.test(topic);
  const register = /create|join|apply|new|register|sign[ -]?up|account|खाता|बनाएँ|ଆକାଉଣ୍ଟ|ତିଆରି/i.test(topic);
  const settings = /profile|settings|geotag|gps|location|map pin|pickup area|delivery area|प्रोफ़ाइल|स्थान|ପ୍ରୋଫାଇଲ୍|ଲୋକେସନ୍/i.test(topic);
  if (!settings && !(courier&&register) && /\basap\b|tiffin|scoofoo|parcel|टिफिन|ଟିଫିନ/i.test(topic)) {
    const school=/scoofoo|school|स्कूल|ସ୍କୁଲ/i.test(topic);
    const href=role==="DELIVERY_AGENT"?(school?"/delivery/dashboard#school-deliveries":"/delivery/dashboard#asap-deliveries"):school?(role==="GUEST"?"/scoofoo/app":"/school-tiffins"):"/asap";
    return {reply:school?"SCOFOO is ASAP Delivery’s home-to-school tiffin service. A school route must be confirmed and an authorised adult receives the tiffin.":`ASAP Delivery handles Paustik orders and nearby tiffins. New home-to-home requests are for sealed tiffins within ${ASAP_MAX_KM} km. Choose SCOFOO for school delivery.`,links:[{label:school?"SCOFOO school tiffins":"Open ASAP Delivery",href}],navigateTo:href,mode:"guided" as const,actionable:true};
  }
  if (/mother kitchen/i.test(topic) && /start|create|register|set up|join|become|apply/i.test(topic)) {
    const href = role === "MOTHER" ? "/mother/dashboard" : "/join/mother";
    return {
      reply: "Open the Mother Kitchen setup page. New partners create an account and complete verification. After approval, finish your kitchen profile, add dishes and publish your menu from your workspace.",
      links: [{ label: role === "MOTHER" ? "Open your Mother Kitchen" : "Start a Mother Kitchen", href }, { label: "Open the Mother Kitchen guide", href: "/mother-guide" }],
      mode: "guided" as const, actionable: true,
    };
  }
  if (/\b(open|find|show|browse)\b.*\bkitchens?\b/i.test(topic) && !courier && !/homemade/i.test(topic)) {
    const href = role === "CUSTOMER" ? "/customer/dashboard#customer-discover" : "/browse#nearby-kitchens";
    return { reply: "Open Mother Kitchens to see the current listings.", links: [{ label: "Browse Mother Kitchens", href }], navigateTo: href, mode: "guided" as const, actionable: true };
  }
  let action: Action | undefined;
  const nonVeg = /non[ -]?veg|meat|chicken|मांसाहारी|ଆମିଷ/i.test(topic);
  const veg = /vegetarian|\bveg\b|plant[ -]?based|शाकाहारी|ନିରାମିଷ/i.test(topic);
  const fees = /\bfees?\b|delivery charge|platform charge|service charge|delivery cost|bill breakdown|शुल्क|ଡେଲିଭରି ଶୁଳ୍କ/i.test(topic);
  const product = /sattu|ସତୁ|सत्तू/i.test(topic) ? "sattu" :
    /ch+h?ena|poda|ପୋଡ଼|छेना/i.test(topic) ? "poda" :
    /pickle|achar|अचार|ଆଚାର/i.test(topic) ? "pickle" : "";
  if (product || /homemade (foods?|products?)|food shop|घर का सामान|ଘରୋଇ ଖାଦ୍ୟ/i.test(topic)) return {
    reply: {
      en: "Open the homemade product listing below. You can check the photo, pack size, availability, and delivery options there.",
      hi: "नीचे घर के बने उत्पाद खोलें। वहाँ फोटो, पैक का आकार, उपलब्धता और डिलीवरी विकल्प देखें।",
      or: "ତଳେ ଘରୋଇ ଖାଦ୍ୟର ତାଲିକା ଖୋଲନ୍ତୁ। ସେଠାରେ ଫଟୋ, ପ୍ୟାକ୍ ଆକାର, ଉପଲବ୍ଧତା ଓ ଡେଲିଭରି ବିକଳ୍ପ ଦେଖନ୍ତୁ।",
    }[language],
    ...(role === "CUSTOMER" ? { navigateTo: "/customer/marketplace" + (product ? "?product=" + product : "") + "#product-catalog" } : {}),
    links: role === "CUSTOMER" ? [{ label: product ? "Open matching homemade products" : "Open homemade products", href: "/customer/marketplace" + (product ? "?product=" + product : "") + "#product-catalog" }] : role === "MOTHER" ? [{ label: "Open your Food shop", href: "/mother/marketplace" }] : [signIn],
    mode: "guided" as const, actionable: true,
  };
  if (fees) return {
    reply: {
      en: "In the cart, choose Review order → View bill & coupons. The bill shows meal price, delivery fee, discounts, wallet credit, and the amount payable. Delivery can vary by distance and offers. Review the actual total before placing your order.",
      hi: "कार्ट में ऑर्डर की समीक्षा करें और बिल व कूपन खोलें। वहाँ खाने की कीमत, डिलीवरी शुल्क, छूट, वॉलेट क्रेडिट और देय रकम दिखती है। ऑर्डर करने से पहले कुल रकम देखें।",
      or: "କାର୍ଟରେ ଅର୍ଡର ଯାଞ୍ଚ କରି ବିଲ୍ ଓ କୁପନ୍ ଖୋଲନ୍ତୁ। ଖାଦ୍ୟ ମୂଲ୍ୟ, ଡେଲିଭରି ଫି, ରିହାତି, ୱାଲେଟ୍ କ୍ରେଡିଟ୍ ଓ ଦେବାକୁ ଥିବା ରାଶି ଦିଶିବ।",
    }[language],
    links: role === "CUSTOMER" ? [{ label: "Browse meals", href: "/customer/dashboard?mode=once#customer-discover" }] : [{ label: "Browse kitchens", href: "/browse" }],
    mode: "guided" as const, actionable: true,
  };
  if (nonVeg || veg) return {
    reply: {
      en: "Use the meal preference filter to see kitchens with matching dishes. Check ingredients and allergens on the meal itself before ordering.",
      hi: "पसंद के भोजन वाले किचन देखने के लिए फ़िल्टर चुनें। ऑर्डर से पहले भोजन की सामग्री और एलर्जी की जानकारी देखें।",
      or: "ପସନ୍ଦର ଖାଦ୍ୟ ଥିବା ରୋଷେଇଘର ପାଇଁ ଫିଲ୍ଟର ବାଛନ୍ତୁ। ଅର୍ଡର ପୂର୍ବରୁ ଖାଦ୍ୟର ଉପାଦାନ ଓ ଆଲର୍ଜି ତଥ୍ୟ ଦେଖନ୍ତୁ।",
    }[language],
    links: role === "CUSTOMER" ? [
      { label: nonVeg ? "Show non-vegetarian options" : "Show vegetarian options", href: "/customer/dashboard?diet=" + (nonVeg ? "non-vegetarian" : "vegetarian") + "#customer-discover" },
      { label: "Show all meals", href: "/customer/dashboard#customer-discover" },
    ] : [{ label: "Browse kitchens", href: "/browse" }],
    mode: "guided" as const, actionable: true,
  };
  if (courier && (register || settings)) action = role === "DELIVERY_AGENT" ? courierSettings : courierSetup;
  else if (/download|install (the )?app|install paustik|apk|डाउनलोड|ଇନଷ୍ଟଲ୍|ଡାଉନଲୋଡ୍/i.test(topic)) action = installHelp;
  else if (settings && role === "DELIVERY_AGENT") action = courierSettings;
  else if (settings && role === "GUEST") action = signInFirst;
  else if (/address|gps|location|map pin|geotag|स्थान|ଲୋକେସନ୍/i.test(topic) && role === "CUSTOMER") action = locationHelp;
  else if (settings) action = profileHelp;
  if (action) return { reply: action.reply[language], links: action.links, mode: "guided" as const, actionable: true };
}

export function isInternalHelpLink(path: unknown): path is string {
  return typeof path === "string" && /^\/[a-z0-9][a-z0-9/#?=_&%.\-]*$/i.test(path);
}
