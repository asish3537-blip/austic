import {deliveryUpdateCopy} from "./delivery-update-copy";
import {asapDeliveryCopy} from "@/lib/asap-delivery-copy";
import {pilotStartCopy} from "@/lib/pilot-start-copy";
import {localDeliveryCopy} from "@/lib/local-delivery-copy";
import {checkoutOfferCopy} from "@/lib/checkout-offer-copy";
import {schoolTranslations} from "@/lib/school-translations";
import {orderExperienceCopy} from "@/lib/order-experience-copy";
import {usabilityTranslations} from "@/lib/usability-translations";
export type UiLanguage = "en" | "hi" | "or";
export const uiTranslations: Record<string, [string, string]> = {
...localDeliveryCopy,
...deliveryUpdateCopy,
"Pay on delivery (UPI)":["डिलीवरी पर UPI भुगतान","ଡେଲିଭରି ସମୟରେ UPI ଦେୟ"],
...asapDeliveryCopy,
"Download the installer and open it on your phone. Requires Android 7 or newer.":["इंस्टॉलर डाउनलोड करके अपने फोन पर खोलें। Android 7 या नया संस्करण आवश्यक है।","ଇନଷ୍ଟଲର୍ ଡାଉନଲୋଡ୍ କରି ନିଜ ଫୋନ୍‌ରେ ଖୋଲନ୍ତୁ। Android 7 କିମ୍ବା ନୂଆ ସଂସ୍କରଣ ଆବଶ୍ୟକ।"],
"Install Paustik app":["Paustik ऐप इंस्टॉल करें","Paustik ଆପ୍ ଇନଷ୍ଟଲ୍ କରନ୍ତୁ"],
"Testing build · Test payments only. This download does not update the PhonePe version.":["परीक्षण बिल्ड · केवल टेस्ट भुगतान। यह डाउनलोड PhonePe संस्करण को नहीं बदलता।","ପରୀକ୍ଷଣ ବିଲ୍ଡ · କେବଳ ଟେଷ୍ଟ ପେମେଣ୍ଟ। ଏହି ଡାଉନଲୋଡ୍ PhonePe ସଂସ୍କରଣ ବଦଳାଏ ନାହିଁ।"],
"Download Android testing app · v2.0.0-test3":["Android परीक्षण ऐप डाउनलोड करें · v2.0.0-test3","Android ପରୀକ୍ଷଣ ଆପ୍ ଡାଉନଲୋଡ୍ କରନ୍ତୁ · v2.0.0-test3"],
"Open the downloaded APK and tap Update. Your existing app data is kept. Android may ask you to allow installs from your browser.":["डाउनलोड की गई APK खोलकर Update दबाएँ। ऐप का मौजूदा डेटा बना रहेगा। Android ब्राउज़र से इंस्टॉल की अनुमति माँग सकता है।","ଡାଉନଲୋଡ୍ ହୋଇଥିବା APK ଖୋଲି Update ଦବାନ୍ତୁ। ଆପଣଙ୍କ ଆପ୍ ତଥ୍ୟ ରହିବ। Android ବ୍ରାଉଜର୍‌ରୁ ଇନଷ୍ଟଲ୍ ଅନୁମତି ମାଗିପାରେ।"],
"Previous Android release":["पिछला Android संस्करण","ପୂର୍ବ Android ସଂସ୍କରଣ"],
"Android 2.0.0 Test · Android 7 or newer.":["Android 2.0.0 टेस्ट · Android 7 या नया संस्करण।","Android 2.0.0 ଟେଷ୍ଟ · Android 7 କିମ୍ବା ନୂଆ ସଂସ୍କରଣ।"],
"dates selected":["तिथियाँ चुनी गईं","ତାରିଖ ବଛାଯାଇଛି"],
"meals chosen":["भोजन चुने गए","ଭୋଜନ ବଛାଯାଇଛି"],
"Single meal checkout":["एक भोजन का चेकआउट","ଗୋଟିଏ ଭୋଜନର ଚେକ୍‌ଆଉଟ୍"],
"One delivery date · No subscription":["एक डिलीवरी तिथि · कोई सदस्यता नहीं","ଗୋଟିଏ ଡେଲିଭରି ତାରିଖ · ସବସ୍କ୍ରିପସନ୍ ନାହିଁ"],
"1. Choose your dates":["1. अपनी तिथियाँ चुनें","1. ନିଜ ତାରିଖ ବାଛନ୍ତୁ"],
"Choose delivery dates":["डिलीवरी की तिथियाँ चुनें","ଡେଲିଭରି ତାରିଖ ବାଛନ୍ତୁ"],
"Select 3–7 dates, then expand each selected day to choose one meal.":["3–7 तिथियाँ चुनें, फिर हर चुने हुए दिन को खोलकर एक भोजन चुनें।","3–7 ତାରିଖ ବାଛନ୍ତୁ, ତାପରେ ପ୍ରତ୍ୟେକ ବଛା ଦିନ ଖୋଲି ଗୋଟିଏ ଭୋଜନ ବାଛନ୍ତୁ।"],
"Select your dates to see their menus.":["मेन्यू देखने के लिए अपनी तिथियाँ चुनें।","ମେନୁ ଦେଖିବାକୁ ନିଜ ତାରିଖ ବାଛନ୍ତୁ।"],
"Choose a meal":["एक भोजन चुनें","ଗୋଟିଏ ଭୋଜନ ବାଛନ୍ତୁ"],
"Review checkout":["चेकआउट की समीक्षा करें","ଚେକ୍‌ଆଉଟ୍ ଯାଞ୍ଚ କରନ୍ତୁ"],
"View details":["विवरण देखें", "ବିବରଣୀ ଦେଖନ୍ତୁ"],
"Price per serving":["प्रति सर्विंग कीमत", "ପ୍ରତି ପରିବେଷଣ ମୂଲ୍ୟ"],
"Availability":["उपलब्धता", "ଉପଲବ୍ଧତା"],
"{count} in stock":["{count} उपलब्ध", "{count} ଉପଲବ୍ଧ"],
"Add to subscription":["सब्सक्रिप्शन में जोड़ें", "ସବସ୍କ୍ରିପସନ୍‌ରେ ଯୋଡ଼ନ୍ତୁ"],
"Remove from subscription":["सब्सक्रिप्शन से हटाएँ", "ସବସ୍କ୍ରିପସନ୍‌ରୁ ହଟାନ୍ତୁ"],
"Install ScooFoo now":["अभी ScooFoo इंस्टॉल करें", "ଏବେ ScooFoo ଇନଷ୍ଟଲ୍ କରନ୍ତୁ"],
"School tiffins with ScooFoo":["ScooFoo के साथ स्कूल टिफिन", "ScooFoo ସହିତ ସ୍କୁଲ୍ ଟିଫିନ୍"],
"Add ScooFoo to your home screen to book and track school tiffin pickups.":["स्कूल टिफिन पिकअप बुक और ट्रैक करने के लिए ScooFoo को होम स्क्रीन पर जोड़ें।", "ସ୍କୁଲ୍ ଟିଫିନ୍ ପିକଅପ୍ ବୁକ୍ ଓ ଟ୍ରାକ୍ କରିବାକୁ ScooFooକୁ ହୋମ୍ ସ୍କ୍ରିନ୍‌ରେ ଯୋଡ଼ନ୍ତୁ।"],
"Open ScooFoo in your browser":["ब्राउज़र में ScooFoo खोलें", "ବ୍ରାଉଜର୍‌ରେ ScooFoo ଖୋଲନ୍ତୁ"],
"How ScooFoo works":["ScooFoo कैसे काम करता है", "ScooFoo କିପରି କାମ କରେ"],
"Set delivery address":["डिलीवरी का पता सेट करें", "ଡେଲିଭରି ଠିକଣା ସେଟ୍ କରନ୍ତୁ"],
"View subscription menu":["सब्सक्रिप्शन मेन्यू देखें", "ସବସ୍କ୍ରିପସନ୍ ମେନୁ ଦେଖନ୍ତୁ"],
"Back to menu":["मेन्यू पर लौटें", "ମେନୁକୁ ଫେରନ୍ତୁ"],
"Back to food shop":["खाद्य दुकान पर लौटें", "ଖାଦ୍ୟ ଦୋକାନକୁ ଫେରନ୍ତୁ"],
"Product details":["उत्पाद विवरण", "ଉତ୍ପାଦ ବିବରଣୀ"],
"Close":["बंद करें", "ବନ୍ଦ କରନ୍ତୁ"],
"Preparation":["तैयारी", "ପ୍ରସ୍ତୁତି"],
"Open paustik.in/scoofoo/install in your browser.": ["अपने ब्राउज़र में paustik.in/scoofoo/install खोलें।","ଆପଣଙ୍କ ବ୍ରାଉଜର୍‌ରେ paustik.in/scoofoo/install ଖୋଲନ୍ତୁ।"],
"Paustik web app":["Paustik वेब ऐप","Paustik ୱେବ୍ ଆପ୍"],
  "Open web app":["वेब ऐप खोलें","ୱେବ୍ ଆପ୍ ଖୋଲନ୍ତୁ"],
  "Scan to get the app.":["ऐप पाने के लिए स्कैन करें।","ଆପ୍ ପାଇବାକୁ ସ୍କାନ୍ କରନ୍ତୁ।"],
  "Install options":["इंस्टॉल करने के विकल्प","ଇନଷ୍ଟଲ୍ ବିକଳ୍ପ"],
  "Find nearby Mother Kitchens, choose your meals and follow every order.":["आस-पास की मदर किचन खोजें, अपना खाना चुनें और हर ऑर्डर ट्रैक करें।","ନିକଟସ୍ଥ ମା’ ରୋଷେଇଘର ଖୋଜନ୍ତୁ, ଭୋଜନ ବାଛନ୍ତୁ ଓ ପ୍ରତି ଅର୍ଡର୍ ଟ୍ରାକ୍ କରନ୍ତୁ।"],
...checkoutOfferCopy,
"Your homemade kitchen":["आपकी घरेलू रसोई","ଆପଣଙ୍କ ଘରୋଇ ରୋଷେଇଘର"],
"Your favourites, beautifully shared.":["आपके पसंदीदा स्वाद, प्यार से साझा।","ଆପଣଙ୍କ ପସନ୍ଦର ସ୍ୱାଦ, ସୁନ୍ଦର ଭାବେ ସମସ୍ତଙ୍କ ପାଇଁ।"],
"Illustrative photo":["प्रतीकात्मक तस्वीर","ଉଦାହରଣ ଫଟୋ"],
"Product photo":["उत्पाद की तस्वीर","ଉତ୍ପାଦର ଫଟୋ"],
"Product photo not added yet":["उत्पाद की तस्वीर अभी नहीं जोड़ी गई","ଉତ୍ପାଦର ଫଟୋ ଏପର୍ଯ୍ୟନ୍ତ ଯୋଡ଼ାଯାଇନାହିଁ"],
"Product photo could not load":["उत्पाद की तस्वीर लोड नहीं हुई","ଉତ୍ପାଦର ଫଟୋ ଲୋଡ୍ ହୋଇପାରିଲା ନାହିଁ"],
"Retry photo":["तस्वीर फिर लोड करें","ଫଟୋ ପୁଣି ଲୋଡ୍ କରନ୍ତୁ"],
"Preparing photo…":["तस्वीर तैयार हो रही है…","ଫଟୋ ପ୍ରସ୍ତୁତ ହେଉଛି…"],
"Replace product photo":["उत्पाद की तस्वीर बदलें","ଉତ୍ପାଦର ଫଟୋ ବଦଳାନ୍ତୁ"],
"Add product photo":["उत्पाद की तस्वीर जोड़ें","ଉତ୍ପାଦର ଫଟୋ ଯୋଡ଼ନ୍ତୁ"],
"Remove product photo":["उत्पाद की तस्वीर हटाएँ","ଉତ୍ପାଦର ଫଟୋ ହଟାନ୍ତୁ"],
"Show your actual food or packaging. JPG, PNG or WebP up to 5 MB; resized before upload.":["अपने असली भोजन या पैकेजिंग की तस्वीर दिखाएँ। 5 MB तक JPG, PNG या WebP; अपलोड से पहले आकार घटाया जाएगा।","ନିଜ ପ୍ରକୃତ ଖାଦ୍ୟ ବା ପ୍ୟାକେଜିଂ ଦେଖାନ୍ତୁ। 5 MB ପର୍ଯ୍ୟନ୍ତ JPG, PNG ବା WebP; ଅପଲୋଡ୍ ପୂର୍ବରୁ ଆକାର କମାଯିବ।"],
"Choose a JPG, PNG or WebP under 5 MB.":["5 MB से छोटी JPG, PNG या WebP चुनें।","5 MB ରୁ ଛୋଟ JPG, PNG ବା WebP ବାଛନ୍ତୁ।"],
"Photo upload is unavailable on this device.":["इस डिवाइस पर तस्वीर अपलोड उपलब्ध नहीं है।","ଏହି ଉପକରଣରେ ଫଟୋ ଅପଲୋଡ୍ ଉପଲବ୍ଧ ନାହିଁ।"],
"Choose a smaller photo.":["छोटी तस्वीर चुनें।","ଛୋଟ ଫଟୋ ବାଛନ୍ତୁ।"],
"Photo could not load.":["तस्वीर लोड नहीं हुई।","ଫଟୋ ଲୋଡ୍ ହୋଇପାରିଲା ନାହିଁ।"],
...usabilityTranslations,
...pilotStartCopy,
...orderExperienceCopy,
"Search meals": ["भोजन खोजें", "ଭୋଜନ ଖୋଜନ୍ତୁ"],
"Menu delivery date": ["भोजन की डिलीवरी तिथि", "ଭୋଜନ ଡେଲିଭରି ତାରିଖ"],
"Chat with Paustik Help":["Paustik सहायता से चैट करें","Paustik ସହାୟତା ସହ ଚାଟ୍ କରନ୍ତୁ"],
"My account":["मेरा खाता","ମୋ ଖାତା"],
"My profile":["मेरी प्रोफ़ाइल","ମୋ ପ୍ରୋଫାଇଲ୍"],
"Settings":["सेटिंग्स","ସେଟିଂସ୍"],
"Orders & history":["ऑर्डर और इतिहास","ଅର୍ଡର୍ ଓ ଇତିହାସ"],
"Push notifications":["पुश सूचनाएं","ପୁଶ୍ ସୂଚନା"],
"Notification inbox":["सूचना इनबॉक्स","ସୂଚନା ଇନବକ୍ସ"],
"Language":["भाषा","ଭାଷା"],
"Account security":["खाते की सुरक्षा","ଖାତା ସୁରକ୍ଷା"],
"Back to app":["ऐप पर वापस जाएं","ଆପ୍‌କୁ ଫେରନ୍ତୁ"],
"Save profile":["प्रोफ़ाइल सहेजें","ପ୍ରୋଫାଇଲ୍ ସଞ୍ଚୟ କରନ୍ତୁ"],
"Make yourself at home":["अपनी प्रोफ़ाइल बनाएं","ନିଜ ପ୍ରୋଫାଇଲ୍ ସଜାନ୍ତୁ"],
"What feels like home today?":["आज घर जैसा क्या खाएंगे?","ଆଜି ଘର ପରି କ’ଣ ଖାଇବେ?"],
"Meal subscriptions":["भोजन सदस्यता","ଭୋଜନ ସବସ୍କ୍ରିପସନ୍"],
"One-time meals":["एक बार का भोजन","ଏକ ଥରର ଭୋଜନ"],
"Homemade products":["घर के बने उत्पाद","ଘରେ ତିଆରି ଉତ୍ପାଦ"],
"Plan 3–7 days":["3–7 दिन की योजना","୩–୭ ଦିନର ଯୋଜନା"],
"Just one day":["सिर्फ एक दिन","କେବଳ ଗୋଟିଏ ଦିନ"],
"Sattu, sweets & more":["सत्तू, मिठाइयां और अधिक","ସତ୍ତୁ, ମିଠା ଓ ଅଧିକ"],
"Your activity":["आपकी गतिविधि","ଆପଣଙ୍କ କାର୍ଯ୍ୟକଳାପ"],
"All orders & history":["सभी ऑर्डर और इतिहास","ସମସ୍ତ ଅର୍ଡର୍ ଓ ଇତିହାସ"],
"Your first order will appear here.":["आपका पहला ऑर्डर यहां दिखेगा।","ଆପଣଙ୍କ ପ୍ରଥମ ଅର୍ଡର୍ ଏଠାରେ ଦେଖାଯିବ।"],
"More filters":["और फ़िल्टर","ଅଧିକ ଫିଲ୍ଟର୍"],
  "Meals": ["भोजन", "ଭୋଜନ"], "Get the app": ["ऐप डाउनलोड करें", "ଆପ୍ ଡାଉନଲୋଡ୍ କରନ୍ତୁ"], "Open app": ["ऐप खोलें", "ଆପ୍ ଖୋଲନ୍ତୁ"], "Help": ["सहायता", "ସହାୟତା"], "Website": ["वेबसाइट", "ୱେବସାଇଟ୍"], "Admin": ["प्रशासक", "ପ୍ରଶାସକ"], "Admin dashboard": ["प्रशासक डैशबोर्ड", "ପ୍ରଶାସକ ଡ୍ୟାସବୋର୍ଡ"], "Admin sign in": ["प्रशासक लॉगिन", "ପ୍ରଶାସକ ଲଗଇନ୍"],
  "Sign in": ["साइन इन करें", "ସାଇନ୍ ଇନ୍ କରନ୍ତୁ"], "Sign out": ["साइन आउट करें", "ସାଇନ୍ ଆଉଟ୍ କରନ୍ତୁ"], "Create account": ["खाता बनाएं", "ଖାତା ଖୋଲନ୍ତୁ"], "Full name": ["पूरा नाम", "ପୂରା ନାମ"], "Email address": ["ईमेल पता", "ଇମେଲ୍ ଠିକଣା"], "Password": ["पासवर्ड", "ପାସୱାର୍ଡ"], "New password": ["नया पासवर्ड", "ନୂଆ ପାସୱାର୍ଡ"], "Confirm password": ["पासवर्ड दोबारा लिखें", "ପାସୱାର୍ଡ ପୁଣି ଲେଖନ୍ତୁ"], "Phone number": ["मोबाइल नंबर", "ମୋବାଇଲ୍ ନମ୍ବର"], "Send code": ["कोड भेजें", "କୋଡ୍ ପଠାନ୍ତୁ"], "Verification code": ["सत्यापन कोड", "ଯାଞ୍ଚ କୋଡ୍"], "Reset password": ["पासवर्ड रीसेट करें", "ପାସୱାର୍ଡ ରିସେଟ୍ କରନ୍ତୁ"], "Forgot password?": ["पासवर्ड भूल गए?", "ପାସୱାର୍ଡ ଭୁଲିଗଲେ?"], "Customer": ["ग्राहक", "ଗ୍ରାହକ"], "Mother entrepreneur": ["माँ उद्यमी", "ମା’ ଉଦ୍ୟୋଗୀ"], "Delivery agent": ["डिलीवरी साथी", "ଡେଲିଭରି ସାଥୀ"],
  "Your meals": ["आपका भोजन", "ଆପଣଙ୍କ ଭୋଜନ"], "Your kitchen": ["आपकी रसोई", "ଆପଣଙ୍କ ରୋଷେଇଘର"], "Your deliveries": ["आपकी डिलीवरी", "ଆପଣଙ୍କ ଡେଲିଭରି"], "Discover": ["खोजें", "ଖୋଜନ୍ତୁ"], "Orders": ["ऑर्डर", "ଅର୍ଡର୍"], "Wallet": ["वॉलेट", "ୱାଲେଟ୍"], "Kitchen": ["रसोई", "ରୋଷେଇଘର"], "Menu": ["मेन्यू", "ମେନୁ"], "Recent orders": ["हाल के ऑर्डर", "ସମ୍ପ୍ରତି ଅର୍ଡର୍"], "Your plans": ["आपकी योजनाएं", "ଆପଣଙ୍କ ଯୋଜନା"], "Your Paustik wallet": ["आपका Paustik वॉलेट", "ଆପଣଙ୍କ Paustik ୱାଲେଟ୍"], "Pilot test wallet": ["पायलट टेस्ट वॉलेट", "ପାଇଲଟ୍ ପରୀକ୍ଷା ୱାଲେଟ୍"], "Add test money": ["टेस्ट क्रेडिट जोड़ें", "ପରୀକ୍ଷା କ୍ରେଡିଟ୍ ଯୋଡ଼ନ୍ତୁ"], "No real charge or bank transfer.": ["कोई असली शुल्क या बैंक ट्रांसफर नहीं।", "କୌଣସି ପ୍ରକୃତ ଚାର୍ଜ କିମ୍ବା ବ୍ୟାଙ୍କ ଟ୍ରାନ୍ସଫର୍ ନାହିଁ।"],
  "This kitchen’s menu": ["इस रसोई का मेन्यू", "ଏହି ରୋଷେଇଘରର ମେନୁ"], "Choose subscription": ["भोजन योजना चुनें", "ଭୋଜନ ଯୋଜନା ବାଛନ୍ତୁ"], "Meal preference": ["भोजन की पसंद", "ଭୋଜନ ପସନ୍ଦ"], "All meals": ["सभी भोजन", "ସମସ୍ତ ଭୋଜନ"], "Vegetarian": ["शाकाहारी", "ନିରାମିଷ"], "Non-vegetarian": ["मांसाहारी", "ଆମିଷ"], "Servings per day": ["प्रतिदिन सर्विंग", "ପ୍ରତିଦିନ ପରିବେଷଣ"], "1. Choose your days and meals": ["1. दिन और भोजन चुनें", "1. ଦିନ ଓ ଭୋଜନ ବାଛନ୍ତୁ"], "2. Review your subscription": ["2. अपनी योजना जांचें", "2. ଆପଣଙ୍କ ଯୋଜନା ଯାଞ୍ଚ କରନ୍ତୁ"], "Select first 3 available days": ["पहले 3 उपलब्ध दिन चुनें", "ପ୍ରଥମ 3ଟି ଉପଲବ୍ଧ ଦିନ ବାଛନ୍ତୁ"], "Total before wallet credit": ["वॉलेट क्रेडिट से पहले कुल", "ୱାଲେଟ୍ କ୍ରେଡିଟ୍ ପୂର୍ବରୁ ମୋଟ"], "Order meal": ["भोजन ऑर्डर करें", "ଭୋଜନ ଅର୍ଡର୍ କରନ୍ତୁ"], "Servings": ["सर्विंग", "ପରିବେଷଣ"], "Clear": ["हटाएं", "ହଟାନ୍ତୁ"], "Search": ["खोजें", "ଖୋଜନ୍ତୁ"],
  "Rate your food & delivery": ["भोजन और डिलीवरी को रेटिंग दें", "ଭୋଜନ ଓ ଡେଲିଭରିକୁ ରେଟିଂ ଦିଅନ୍ତୁ"], "How was this order?": ["आपका ऑर्डर कैसा था?", "ଆପଣଙ୍କ ଅର୍ଡର୍ କିପରି ଥିଲା?"], "Food rating": ["भोजन की रेटिंग", "ଭୋଜନ ରେଟିଂ"], "Delivery rating": ["डिलीवरी की रेटिंग", "ଡେଲିଭରି ରେଟିଂ"], "Select a score": ["अंक चुनें", "ଅଙ୍କ ବାଛନ୍ତୁ"], "Food feedback (optional)": ["भोजन पर सुझाव (वैकल्पिक)", "ଭୋଜନ ମତାମତ (ଇଚ୍ଛାଧୀନ)"], "Delivery feedback (optional)": ["डिलीवरी पर सुझाव (वैकल्पिक)", "ଡେଲିଭରି ମତାମତ (ଇଚ୍ଛାଧୀନ)"], "Save feedback": ["सुझाव सहेजें", "ମତାମତ ସଞ୍ଚୟ କରନ୍ତୁ"], "Courier GPS available": ["डिलीवरी साथी की GPS स्थिति उपलब्ध है", "ଡେଲିଭରି ସାଥୀଙ୍କ GPS ଅବସ୍ଥାନ ଉପଲବ୍ଧ"], "Track order": ["ऑर्डर ट्रैक करें", "ଅର୍ଡର୍ ଟ୍ରାକ୍ କରନ୍ତୁ"],
  "Overview": ["सारांश", "ସାରାଂଶ"], "Analytics": ["विश्लेषण", "ବିଶ୍ଳେଷଣ"], "Operations map": ["संचालन मानचित्र", "ପରିଚାଳନା ମାନଚିତ୍ର"], "Kitchens & menus": ["रसोई और मेन्यू", "ରୋଷେଇଘର ଓ ମେନୁ"], "Finance & activity": ["वित्त और गतिविधि", "ଅର୍ଥ ଓ କାର୍ଯ୍ୟକଳାପ"], "Accounts & roles": ["खाते और भूमिकाएं", "ଖାତା ଓ ଭୂମିକା"], "Payment settings": ["भुगतान सेटिंग्स", "ଦେୟ ସେଟିଂ"], "Security": ["सुरक्षा", "ସୁରକ୍ଷା"], "Operations overview": ["संचालन सारांश", "ପରିଚାଳନା ସାରାଂଶ"], "Latest orders": ["नवीनतम ऑर्डर", "ସଦ୍ୟତମ ଅର୍ଡର୍"], "Needs your attention": ["आपकी समीक्षा जरूरी है", "ଆପଣଙ୍କ ସମୀକ୍ଷା ଆବଶ୍ୟକ"], "Your community": ["आपका समुदाय", "ଆପଣଙ୍କ ସମୁଦାୟ"], "Active subscriptions": ["सक्रिय योजनाएं", "ସକ୍ରିୟ ଯୋଜନା"], "Order pipeline": ["ऑर्डर की स्थिति", "ଅର୍ଡର୍ ସ୍ଥିତି"], "Refresh locations": ["स्थान अपडेट करें", "ଅବସ୍ଥାନ ଅପଡେଟ୍ କରନ୍ତୁ"], "Neighbourhood map": ["पड़ोस का मानचित्र", "ପଡ଼ୋଶୀ ଅଞ୍ଚଳର ମାନଚିତ୍ର"],
};
Object.assign(uiTranslations, {
  "App preview": ["ऐप पूर्वावलोकन", "ଆପ୍ ପୂର୍ବାବଲୋକନ"], "Your orders & tracking": ["आपके ऑर्डर और ट्रैकिंग", "ଆପଣଙ୍କ ଅର୍ଡର୍ ଓ ଟ୍ରାକିଂ"], "Refresh orders": ["ऑर्डर ताज़ा करें", "ଅର୍ଡର୍ ଅପଡେଟ୍ କରନ୍ତୁ"],
  "Demo marketplace & P&L": ["डेमो बाज़ार और लाभ-हानि", "ଡେମୋ ବଜାର ଓ ଲାଭ-କ୍ଷତି"],
  "A little taste of home.": ["घर के स्वाद का एहसास।", "ଘର ଭଳି ସ୍ୱାଦ।"], "From her kitchen. To your table.": ["माँ की रसोई से आपकी थाली तक।", "ମା’ଙ୍କ ରୋଷେଇଘରୁ ଆପଣଙ୍କ ଥାଳିକୁ।"], "Fresh lunches from mothers in your neighbourhood. Choose your kitchen. Make the week yours.": ["आपके पड़ोस की माताओं का ताज़ा भोजन। अपनी रसोई और अपने भोजन के दिन चुनें।", "ଆପଣଙ୍କ ପଡ଼ୋଶୀ ମା’ମାନଙ୍କ ତାଜା ଭୋଜନ। ନିଜ ପସନ୍ଦର ରୋଷେଇଘର ଓ ଦିନ ବାଛନ୍ତୁ।"], "Find your kitchen →": ["अपनी रसोई खोजें →", "ନିଜ ରୋଷେଇଘର ଖୋଜନ୍ତୁ →"], "Get the Android app": ["एंड्रॉइड ऐप डाउनलोड करें", "ଆଣ୍ଡ୍ରଏଡ୍ ଆପ୍ ଡାଉନଲୋଡ୍ କରନ୍ତୁ"], "Mother-led kitchens": ["माताओं की रसोई", "ମା’ଙ୍କ ରୋଷେଇଘର"], "Meet the mothers cooking in your neighbourhood.": ["अपने पड़ोस में खाना बनाने वाली माताओं से मिलें।", "ଆପଣଙ୍କ ପଡ଼ୋଶୀ ରୋଷେଇ କରୁଥିବା ମା’ମାନଙ୍କୁ ଜାଣନ୍ତୁ।"], "A week, your way": ["आपका सप्ताह, आपकी पसंद", "ଆପଣଙ୍କ ସପ୍ତାହ, ଆପଣଙ୍କ ପସନ୍ଦ"], "Choose a kitchen and reserve 3–7 meal days.": ["रसोई चुनें और 3–7 दिनों का भोजन बुक करें।", "ରୋଷେଇଘର ବାଛି 3–7 ଦିନର ଭୋଜନ ବୁକ୍ କରନ୍ତୁ।"], "Follow your lunch": ["अपने भोजन की स्थिति देखें", "ଆପଣଙ୍କ ଭୋଜନ ସ୍ଥିତି ଦେଖନ୍ତୁ"], "See preparation, pickup and delivery updates.": ["तैयारी, पिकअप और डिलीवरी के अपडेट देखें।", "ପ୍ରସ୍ତୁତି, ପିକଅପ୍ ଓ ଡେଲିଭରି ଅପଡେଟ୍ ଦେଖନ୍ତୁ।"], "Simple choices. Clear prices.": ["आसान विकल्प। साफ कीमतें।", "ସହଜ ପସନ୍ଦ। ସ୍ପଷ୍ଟ ମୂଲ୍ୟ।"], "Your kitchen. A new beginning.": ["आपकी रसोई। एक नई शुरुआत।", "ଆପଣଙ୍କ ରୋଷେଇଘର। ଏକ ନୂଆ ଆରମ୍ଭ।"], "Bring your cooking to your neighbourhood.": ["अपने पड़ोस तक अपना खाना पहुंचाएं।", "ଆପଣଙ୍କ ରୋଷେଇକୁ ପଡ଼ୋଶୀଙ୍କ ପାଖରେ ପହଞ୍ଚାନ୍ତୁ।"], "Become a kitchen partner →": ["रसोई भागीदार बनें →", "ରୋଷେଇଘର ସାଥୀ ହୁଅନ୍ତୁ →"], "Base meal": ["सादा भोजन", "ସାଧାରଣ ଭୋଜନ"], "Egg meal": ["अंडे वाला भोजन", "ଅଣ୍ଡା ଭୋଜନ"], "Cheese meal": ["चीज़ वाला भोजन", "ଚିଜ୍ ଭୋଜନ"], "Chicken meal": ["चिकन वाला भोजन", "ଚିକେନ୍ ଭୋଜନ"], "All ₹500 of extra test credit has been added.": ["पूरे ₹500 का अतिरिक्त टेस्ट क्रेडिट जोड़ा जा चुका है।", "ସମସ୍ତ ₹500 ଅତିରିକ୍ତ ପରୀକ୍ଷା କ୍ରେଡିଟ୍ ଯୋଡ଼ାଯାଇଛି।"], "Test evidence": ["परीक्षण प्रमाण", "ପରୀକ୍ଷା ପ୍ରମାଣ"],
  "A subscription requires at least three different days; multiple servings on one day still count as one day.": ["भोजन योजना के लिए कम से कम तीन अलग दिन चुनें। एक दिन में कई सर्विंग लेने पर भी वह एक ही दिन गिना जाता है।", "ଭୋଜନ ଯୋଜନା ପାଇଁ ଅତି କମରେ ତିନୋଟି ଭିନ୍ନ ଦିନ ବାଛନ୍ତୁ। ଗୋଟିଏ ଦିନରେ ଅଧିକ ପରିବେଷଣ ନେଲେ ମଧ୍ୟ ତାହା ଗୋଟିଏ ଦିନ ଭାବେ ଗଣାଯାଏ।"],
  "Choose at least 3 days": ["कम से कम 3 दिन चुनें", "ଅତି କମରେ 3ଟି ଦିନ ବାଛନ୍ତୁ"], "Reserve selected meal days": ["चुने हुए दिन बुक करें", "ବଛାଯାଇଥିବା ଦିନ ବୁକ୍ କରନ୍ତୁ"],
  "₹555 starter test credit, plus up to ₹500 extra per account. Test credit is not a cash deposit and cannot be withdrawn. It can be used for pilot meal reservations.": ["शुरुआत में ₹555 टेस्ट क्रेडिट और प्रति खाते में ₹500 तक अतिरिक्त टेस्ट क्रेडिट। यह नकद जमा नहीं है और निकाला नहीं जा सकता। इसे पायलट भोजन बुकिंग में उपयोग करें।", "ଆରମ୍ଭରେ ₹555 ପରୀକ୍ଷା କ୍ରେଡିଟ୍ ଓ ପ୍ରତି ଖାତାରେ ₹500 ପର୍ଯ୍ୟନ୍ତ ଅତିରିକ୍ତ କ୍ରେଡିଟ୍। ଏହା ପ୍ରକୃତ ଟଙ୍କା ଜମା ନୁହେଁ ଓ ଉଠାଯାଇପାରିବ ନାହିଁ। ପାଇଲଟ୍ ଭୋଜନ ବୁକିଂ ପାଇଁ ବ୍ୟବହାର କରନ୍ତୁ।"],
  "Order placed": ["ऑर्डर दर्ज हुआ", "ଅର୍ଡର୍ ହୋଇଛି"], "Confirmed": ["पुष्टि हुई", "ନିଶ୍ଚିତ ହୋଇଛି"], "Preparing": ["भोजन तैयार हो रहा है", "ଭୋଜନ ପ୍ରସ୍ତୁତ ହେଉଛି"], "Ready for pickup": ["पिकअप के लिए तैयार", "ପିକଅପ୍ ପାଇଁ ପ୍ରସ୍ତୁତ"], "Delivery assigned": ["डिलीवरी साथी नियुक्त", "ଡେଲିଭରି ସାଥୀ ନିଯୁକ୍ତ"], "Picked up": ["पिकअप हो गया", "ପିକଅପ୍ ହୋଇଛି"], "Out for delivery": ["डिलीवरी के लिए निकला", "ଡେଲିଭରି ପାଇଁ ବାହାରିଛି"], "Delivered": ["डिलीवरी पूरी हुई", "ଡେଲିଭରି ସମ୍ପୂର୍ଣ୍ଣ"], "Cancelled": ["रद्द हुआ", "ବାତିଲ୍ ହୋଇଛି"], "Loading…": ["लोड हो रहा है…", "ଲୋଡ୍ ହେଉଛି…"], "Save feedback": ["सुझाव सहेजें", "ମତାମତ ସଞ୍ଚୟ କରନ୍ତୁ"],
});
Object.assign(uiTranslations, {
  "Active orders": [
    "चल रहे ऑर्डर",
    "ଚାଲୁଥିବା ଅର୍ଡର୍"
  ],
  "Happening now": [
    "अभी का काम",
    "ଏବେର କାମ"
  ],
  "Pay & track": [
    "भुगतान और स्थिति देखें",
    "ଦେୟ ଓ ସ୍ଥିତି ଦେଖନ୍ତୁ"
  ],
  "Track my orders →": [
    "मेरे ऑर्डर देखें →",
    "ମୋ ଅର୍ଡର୍ ଦେଖନ୍ତୁ →"
  ],
  "Change →": [
    "बदलें →",
    "ବଦଳାନ୍ତୁ →"
  ],
  "Incoming orders": [
    "नए और चल रहे ऑर्डर",
    "ନୂଆ ଓ ଚାଲୁଥିବା ଅର୍ଡର୍"
  ],
  "Kitchen queue": [
    "पहले यह काम करें",
    "ପ୍ରଥମେ ଏହି କାମ କରନ୍ତୁ"
  ],
  "Accept order": [
    "ऑर्डर स्वीकार करें",
    "ଅର୍ଡର୍ ଗ୍ରହଣ କରନ୍ତୁ"
  ],
  "Decline": [
    "मना करें",
    "ମନା କରନ୍ତୁ"
  ],
  "Start cooking": [
    "खाना बनाना शुरू करें",
    "ରୋଷେଇ ଆରମ୍ଭ କରନ୍ତୁ"
  ],
  "Cancel": [
    "रद्द करें",
    "ବାତିଲ୍ କରନ୍ତୁ"
  ],
  "Ready for courier": [
    "खाना तैयार है",
    "ଭୋଜନ ପ୍ରସ୍ତୁତ ଅଛି"
  ],
  "For": [
    "के लिए",
    "ପାଇଁ"
  ],
  "No open orders yet": [
    "अभी कोई नया ऑर्डर नहीं है",
    "ଏବେ କୌଣସି ନୂଆ ଅର୍ଡର୍ ନାହିଁ"
  ],
  "New customer orders will appear here for you to accept and prepare.": [
    "नए ऑर्डर यहीं दिखेंगे। स्वीकार करके खाना तैयार करें।",
    "ନୂଆ ଅର୍ଡର୍ ଏଠାରେ ଦେଖାଯିବ। ଗ୍ରହଣ କରି ଭୋଜନ ପ୍ରସ୍ତୁତ କରନ୍ତୁ।"
  ],
  "Waiting for an approved courier to claim.": [
    "डिलीवरी साथी के स्वीकार करने का इंतज़ार है।",
    "ଡେଲିଭରି ସାଥୀ ଗ୍ରହଣ କରିବାକୁ ଅପେକ୍ଷା ଅଛି।"
  ],
  "Courier accepted this delivery.": [
    "डिलीवरी साथी ने स्वीकार कर लिया है।",
    "ଡେଲିଭରି ସାଥୀ ଗ୍ରହଣ କରିଛନ୍ତି।"
  ],
  "Courier picked up this order.": [
    "डिलीवरी साथी ने खाना ले लिया है।",
    "ଡେଲିଭରି ସାଥୀ ଭୋଜନ ନେଇଛନ୍ତି।"
  ],
  "Courier is on the way to the customer.": [
    "खाना ग्राहक तक पहुंच रहा है।",
    "ଭୋଜନ ଗ୍ରାହକଙ୍କ ପାଖକୁ ଯାଉଛି।"
  ],
  "Mother entrepreneur workspace": [
    "माँ की रसोई का काम",
    "ମା’ଙ୍କ ରୋଷେଇଘର କାମ"
  ],
  "Add / update meals ↓": [
    "भोजन जोड़ें या बदलें ↓",
    "ଭୋଜନ ଯୋଡ଼ନ୍ତୁ ବା ବଦଳାନ୍ତୁ ↓"
  ],
  "Product requests →": [
    "उत्पाद के अनुरोध →",
    "ଉତ୍ପାଦ ଅନୁରୋଧ →"
  ],
  "Sell homemade products →": [
    "घर के उत्पाद बेचें →",
    "ଘରୋଇ ଉତ୍ପାଦ ବିକ୍ରି କରନ୍ତୁ →"
  ],
  "Your homemade product shop →": [
    "आपके घर के उत्पादों की दुकान →",
    "ଆପଣଙ୍କ ଘରୋଇ ଉତ୍ପାଦ ଦୋକାନ →"
  ],
  "Your homemade product shop": [
    "आपकी घर के उत्पादों की दुकान",
    "ଆପଣଙ୍କ ଘରୋଇ ଉତ୍ପାଦ ଦୋକାନ"
  ],
  "Earnings & planning": [
    "कमाई और योजना",
    "ରୋଜଗାର ଓ ଯୋଜନା"
  ],
  "Kitchen profile & logo": [
    "रसोई की जानकारी और लोगो",
    "ରୋଷେଇଘର ପରିଚୟ ଓ ଲୋଗୋ"
  ],
  "Menu items": [
    "भोजन के विकल्प",
    "ଭୋଜନ ବିକଳ୍ପ"
  ],
  "Live and available to customers": [
    "ग्राहकों के लिए उपलब्ध",
    "ଗ୍ରାହକଙ୍କ ପାଇଁ ଉପଲବ୍ଧ"
  ],
  "Paustik verified": [
    "Paustik द्वारा सत्यापित",
    "Paustik ଦ୍ୱାରା ଯାଞ୍ଚ ହୋଇଛି"
  ],
  "Waiting for Paustik approval": [
    "Paustik की मंज़ूरी का इंतज़ार",
    "Paustik ଅନୁମୋଦନକୁ ଅପେକ୍ଷା"
  ],
  "Weekly menu": [
    "हफ़्ते का मेन्यू",
    "ସପ୍ତାହର ମେନୁ"
  ],
  "Add a meal": [
    "भोजन जोड़ें",
    "ଭୋଜନ ଯୋଡ଼ନ୍ତୁ"
  ],
  "Update meal": [
    "भोजन बदलें",
    "ଭୋଜନ ବଦଳାନ୍ତୁ"
  ],
  "Publish menu": [
    "मेन्यू ग्राहकों को दिखाएं",
    "ଗ୍ରାହକଙ୍କୁ ମେନୁ ଦେଖାନ୍ତୁ"
  ],
  "Publishing…": [
    "मेन्यू जारी हो रहा है…",
    "ମେନୁ ପ୍ରକାଶ ହେଉଛି…"
  ],
  "Meal period": [
    "भोजन का समय",
    "ଭୋଜନ ସମୟ"
  ],
  "Breakfast": [
    "नाश्ता",
    "ଜଳଖିଆ"
  ],
  "Lunch": [
    "दोपहर का भोजन",
    "ମଧ୍ୟାହ୍ନ ଭୋଜନ"
  ],
  "Light dinner": [
    "हल्का रात का भोजन",
    "ହାଲୁକା ରାତ୍ରି ଭୋଜନ"
  ],
  "Meal name": [
    "भोजन का नाम",
    "ଭୋଜନ ନାମ"
  ],
  "Description": [
    "जानकारी",
    "ବିବରଣୀ"
  ],
  "Price (₹)": [
    "कीमत (₹)",
    "ମୂଲ୍ୟ (₹)"
  ],
  "Meal tier": [
    "भोजन का प्रकार",
    "ଭୋଜନ ପ୍ରକାର"
  ],
  "Servings available": [
    "कितने लोगों का भोजन उपलब्ध है",
    "କେତେ ଜଣଙ୍କ ଭୋଜନ ଉପଲବ୍ଧ"
  ],
  "Serving date": [
    "भोजन की तारीख",
    "ଭୋଜନ ତାରିଖ"
  ],
  "Delivery time (India)": [
    "डिलीवरी का समय (भारत)",
    "ଡେଲିଭରି ସମୟ (ଭାରତ)"
  ],
  "Cancel edit": [
    "बदलाव रद्द करें",
    "ପରିବର୍ତ୍ତନ ବାତିଲ୍ କରନ୍ତୁ"
  ],
  "Scheduled meals": [
    "तय किए गए भोजन",
    "ନିର୍ଦ୍ଧାରିତ ଭୋଜନ"
  ],
  "Edit": [
    "बदलें",
    "ବଦଳାନ୍ତୁ"
  ],
  "Remove": [
    "हटाएं",
    "ହଟାନ୍ତୁ"
  ],
  "Live": [
    "उपलब्ध",
    "ଉପଲବ୍ଧ"
  ],
  "Draft": [
    "अभी ग्राहकों को नहीं दिखता",
    "ଏବେ ଗ୍ରାହକଙ୍କୁ ଦେଖାଯାଉନାହିଁ"
  ],
  "VEG": [
    "शाकाहारी",
    "ନିରାମିଷ"
  ],
  "NON-VEG": [
    "मांसाहारी",
    "ଆମିଷ"
  ],
  "Your menu is empty": [
    "अभी मेन्यू खाली है",
    "ଏବେ ମେନୁ ଖାଲି ଅଛି"
  ],
  "Your route": [
    "अब आपकी डिलीवरी",
    "ଏବେ ଆପଣଙ୍କ ଡେଲିଭରି"
  ],
  "Assigned deliveries": [
    "आपके स्वीकार किए हुए ऑर्डर",
    "ଆପଣ ଗ୍ରହଣ କରିଥିବା ଅର୍ଡର୍"
  ],
  "Available deliveries": [
    "स्वीकार करने के लिए ऑर्डर",
    "ଗ୍ରହଣ କରିବା ପାଇଁ ଅର୍ଡର୍"
  ],
  "Ready nearby": [
    "आसपास तैयार ऑर्डर",
    "ପାଖରେ ପ୍ରସ୍ତୁତ ଅର୍ଡର୍"
  ],
  "Accept delivery": [
    "डिलीवरी स्वीकार करें",
    "ଡେଲିଭରି ଗ୍ରହଣ କରନ୍ତୁ"
  ],
  "Accepting…": [
    "स्वीकार हो रहा है…",
    "ଗ୍ରହଣ ହେଉଛି…"
  ],
  "Head to pickup": [
    "खाना लेने जाएं",
    "ଭୋଜନ ନେବାକୁ ଯାଆନ୍ତୁ"
  ],
  "Kitchen pickup code": [
    "माँ से पिकअप कोड लें",
    "ମା’ଙ୍କଠାରୁ ପିକଅପ୍ କୋଡ୍ ନିଅନ୍ତୁ"
  ],
  "Customer delivery code": [
    "ग्राहक से डिलीवरी कोड लें",
    "ଗ୍ରାହକଙ୍କଠାରୁ ଡେଲିଭରି କୋଡ୍ ନିଅନ୍ତୁ"
  ],
  "Verify code &": [
    "कोड जांचें और",
    "କୋଡ୍ ଯାଞ୍ଚ କରି"
  ],
  "collect": [
    "खाना लें",
    "ଭୋଜନ ନିଅନ୍ତୁ"
  ],
  "complete": [
    "डिलीवरी पूरी करें",
    "ଡେଲିଭରି ସମ୍ପୂର୍ଣ୍ଣ କରନ୍ତୁ"
  ],
  "Confirm using nearby GPS": [
    "पास पहुंचकर GPS से पुष्टि करें",
    "ପାଖରେ ପହଞ୍ଚି GPS ଦ୍ୱାରା ନିଶ୍ଚିତ କରନ୍ତୁ"
  ],
  "No delivery assigned": [
    "अभी कोई डिलीवरी नहीं मिली",
    "ଏବେ କୌଣସି ଡେଲିଭରି ମିଳିନାହିଁ"
  ],
  "No ready jobs nearby": [
    "आसपास कोई तैयार ऑर्डर नहीं है",
    "ପାଖରେ କୌଣସି ପ୍ରସ୍ତୁତ ଅର୍ଡର୍ ନାହିଁ"
  ],
  "Pickup:": [
    "खाना यहां से लें:",
    "ଏଠାରୁ ଭୋଜନ ନିଅନ୍ତୁ:"
  ],
  "· Drop-off:": [
    "· यहां पहुंचाएं:",
    "· ଏଠାରେ ପହଞ୍ଚାନ୍ତୁ:"
  ],
  "accepted estimate": [
    "स्वीकार की गई अनुमानित कमाई",
    "ଗ୍ରହଣ କରାଯାଇଥିବା ଆନୁମାନିକ ରୋଜଗାର"
  ],
  "estimated pay": [
    "अनुमानित कमाई",
    "ଆନୁମାନିକ ରୋଜଗାର"
  ],
  "Your delivery area": [
    "आपका डिलीवरी क्षेत्र",
    "ଆପଣଙ୍କ ଡେଲିଭରି ଅଞ୍ଚଳ"
  ],
  "Pickup search radius": [
    "कितनी दूरी तक ऑर्डर खोजें",
    "କେତେ ଦୂର ପର୍ଯ୍ୟନ୍ତ ଅର୍ଡର୍ ଖୋଜିବେ"
  ],
  "Carrying capacity · meal units": [
    "कितने भोजन ले जा सकते हैं",
    "କେତେଟି ଭୋଜନ ନେଇପାରିବେ"
  ],
  "Use current GPS": [
    "वर्तमान जगह का उपयोग करें",
    "ବର୍ତ୍ତମାନ ଅବସ୍ଥାନ ବ୍ୟବହାର କରନ୍ତୁ"
  ],
  "Go offline": [
    "नए ऑर्डर लेना बंद करें",
    "ନୂଆ ଅର୍ଡର୍ ନେବା ବନ୍ଦ କରନ୍ତୁ"
  ],
  "Updating location…": [
    "जगह जांच रहे हैं…",
    "ଅବସ୍ଥାନ ଯାଞ୍ଚ ହେଉଛି…"
  ],
  "GPS not accurate? Choose a pickup area": [
    "GPS सही नहीं? पिकअप क्षेत्र चुनें",
    "GPS ଠିକ୍ ନୁହେଁ? ପିକଅପ୍ ଅଞ୍ଚଳ ବାଛନ୍ତୁ"
  ],
  "Apply radius to saved area": [
    "सहेजी जगह की दूरी बदलें",
    "ସଞ୍ଚିତ ଅବସ୍ଥାନର ଦୂରତା ବଦଳାନ୍ତୁ"
  ],
  "Pickup area": [
    "पिकअप क्षेत्र",
    "ପିକଅପ୍ ଅଞ୍ଚଳ"
  ],
  "Choose a nearby kitchen area": [
    "पास की रसोई का क्षेत्र चुनें",
    "ପାଖ ରୋଷେଇଘର ଅଞ୍ଚଳ ବାଛନ୍ତୁ"
  ],
  "Use this pickup area": [
    "यह क्षेत्र चुनें",
    "ଏହି ଅଞ୍ଚଳ ବାଛନ୍ତୁ"
  ],
  "Your collection batch": [
    "साथ ले जाने वाले ऑर्डर",
    "ଏକାଠି ନେବା ଅର୍ଡର୍"
  ],
  "Collect": [
    "खाना लें",
    "ଭୋଜନ ନିଅନ୍ତୁ"
  ],
  "Deliver": [
    "पहुंचाएं",
    "ପହଞ୍ଚାନ୍ତୁ"
  ],
  "New delivery request": [
    "नई डिलीवरी का अनुरोध",
    "ନୂଆ ଡେଲିଭରି ଅନୁରୋଧ"
  ],
  "New nearby order": [
    "आसपास नया ऑर्डर",
    "ପାଖରେ ନୂଆ ଅର୍ଡର୍"
  ],
  "Not now": [
    "अभी नहीं",
    "ଏବେ ନୁହେଁ"
  ],
  "Upcoming nearby pickups": [
    "आने वाले पिकअप",
    "ଆଗାମୀ ପିକଅପ୍"
  ],
  "View upcoming offer": [
    "आने वाला ऑर्डर देखें",
    "ଆଗାମୀ ଅର୍ଡର୍ ଦେଖନ୍ତୁ"
  ],
  "Start location sharing": [
    "अपनी जगह साझा करें",
    "ନିଜ ଅବସ୍ଥାନ ସେୟାର୍ କରନ୍ତୁ"
  ],
  "Stop sharing": [
    "जगह साझा करना बंद करें",
    "ଅବସ୍ଥାନ ସେୟାର୍ ବନ୍ଦ କରନ୍ତୁ"
  ],
  "Resume location sharing": [
    "जगह फिर साझा करें",
    "ପୁଣି ଅବସ୍ଥାନ ସେୟାର୍ କରନ୍ତୁ"
  ],
  "Revoke location sharing": [
    "जगह साझा करना बंद करें",
    "ଅବସ୍ଥାନ ସେୟାର୍ ବନ୍ଦ କରନ୍ତୁ"
  ],
  "Saving…": [
    "सहेज रहे हैं…",
    "ସଞ୍ଚୟ ହେଉଛି…"
  ],
  "Requests & orders ·": [
    "अनुरोध और ऑर्डर ·",
    "ଅନୁରୋଧ ଓ ଅର୍ଡର୍ ·"
  ],
  "Browse products ↓": [
    "उत्पाद देखें ↓",
    "ଉତ୍ପାଦ ଦେଖନ୍ତୁ ↓"
  ],
  "Add a product ↓": [
    "उत्पाद जोड़ें ↓",
    "ଉତ୍ପାଦ ଯୋଡ଼ନ୍ତୁ ↓"
  ],
  "Product requests & agreed times": [
    "उत्पाद अनुरोध और तय समय",
    "ଉତ୍ପାଦ ଅନୁରୋଧ ଓ ନିର୍ଦ୍ଧାରିତ ସମୟ"
  ],
  "Accept requested time": [
    "यह समय स्वीकार करें",
    "ଏହି ସମୟ ଗ୍ରହଣ କରନ୍ତୁ"
  ],
  "Proposed delivery:": [
    "डिलीवरी का प्रस्तावित समय:",
    "ପ୍ରସ୍ତାବିତ ଡେଲିଭରି ସମୟ:"
  ],
  "Send time proposal": [
    "नया समय भेजें",
    "ନୂଆ ସମୟ ପଠାନ୍ତୁ"
  ],
  "Cancel request": [
    "अनुरोध रद्द करें",
    "ଅନୁରୋଧ ବାତିଲ୍ କରନ୍ତୁ"
  ],
  "Decline request": [
    "अनुरोध मना करें",
    "ଅନୁରୋଧ ମନା କରନ୍ତୁ"
  ],
  "View order": [
    "ऑर्डर देखें",
    "ଅର୍ଡର୍ ଦେଖନ୍ତୁ"
  ],
  "No product requests yet.": [
    "अभी उत्पाद का कोई अनुरोध नहीं है।",
    "ଏବେ କୌଣସି ଉତ୍ପାଦ ଅନୁରୋଧ ନାହିଁ।"
  ],
  "How product ordering works": [
    "उत्पाद कैसे खरीदें",
    "ଉତ୍ପାଦ କିପରି କିଣିବେ"
  ],
  "Edit product": [
    "उत्पाद बदलें",
    "ଉତ୍ପାଦ ବଦଳାନ୍ତୁ"
  ],
  "Add a homemade product": [
    "घर का बना उत्पाद जोड़ें",
    "ଘରୋଇ ଉତ୍ପାଦ ଯୋଡ଼ନ୍ତୁ"
  ],
  "Product name": [
    "उत्पाद का नाम",
    "ଉତ୍ପାଦ ନାମ"
  ],
  "Product category": [
    "उत्पाद का प्रकार",
    "ଉତ୍ପାଦ ପ୍ରକାର"
  ],
  "Sattu & breakfast staples": [
    "सत्तू और नाश्ता",
    "ସତ୍ତୁ ଓ ଜଳଖିଆ"
  ],
  "Homemade sweets": [
    "घर की मिठाइयां",
    "ଘରୋଇ ମିଠା"
  ],
  "Pickles & accompaniments": [
    "अचार और अन्य चीजें",
    "ଆଚାର ଓ ଅନ୍ୟ ଖାଦ୍ୟ"
  ],
  "Other homemade food": [
    "घर का अन्य खाना",
    "ଅନ୍ୟ ଘରୋଇ ଖାଦ୍ୟ"
  ],
  "Diet": [
    "भोजन प्रकार",
    "ଖାଦ୍ୟ ପ୍ରକାର"
  ],
  "Pack / unit": [
    "पैक का वजन या मात्रा",
    "ପ୍ୟାକ୍ ଓଜନ ବା ପରିମାଣ"
  ],
  "Price per unit · ₹": [
    "हर पैक की कीमत · ₹",
    "ପ୍ରତି ପ୍ୟାକ୍ ମୂଲ୍ୟ · ₹"
  ],
  "Units available": [
    "कितने पैक उपलब्ध हैं",
    "କେତେଟି ପ୍ୟାକ୍ ଉପଲବ୍ଧ"
  ],
  "Minimum units per order": [
    "कम से कम कितने पैक लेने होंगे",
    "ଅତି କମରେ କେତେଟି ପ୍ୟାକ୍ ନେବାକୁ ହେବ"
  ],
  "Readiness": [
    "खाना कब तैयार होगा",
    "ଖାଦ୍ୟ କେବେ ପ୍ରସ୍ତୁତ ହେବ"
  ],
  "Made to order": [
    "ऑर्डर मिलने पर बनाएंगे",
    "ଅର୍ଡର୍ ମିଳିଲେ ତିଆରି ହେବ"
  ],
  "Prepared batch / ready now": [
    "अभी तैयार है",
    "ଏବେ ପ୍ରସ୍ତୁତ ଅଛି"
  ],
  "Minimum preparation minutes": [
    "तैयारी में कम से कम कितने मिनट",
    "ପ୍ରସ୍ତୁତି ପାଇଁ ଅତି କମରେ କେତେ ମିନିଟ୍"
  ],
  "Storage instructions": [
    "कैसे सुरक्षित रखें",
    "କିପରି ସଂରକ୍ଷଣ କରିବେ"
  ],
  "Save product": [
    "उत्पाद सहेजें",
    "ଉତ୍ପାଦ ସଞ୍ଚୟ କରନ୍ତୁ"
  ],
  "Search products or kitchens": [
    "उत्पाद या रसोई खोजें",
    "ଉତ୍ପାଦ ବା ରୋଷେଇଘର ଖୋଜନ୍ତୁ"
  ],
  "Category": [
    "प्रकार",
    "ପ୍ରକାର"
  ],
  "All products": [
    "सभी उत्पाद",
    "ସମସ୍ତ ଉତ୍ପାଦ"
  ],
  "Sattu & breakfast": [
    "सत्तू और नाश्ता",
    "ସତ୍ତୁ ଓ ଜଳଖିଆ"
  ],
  "Sweets": [
    "मिठाइयां",
    "ମିଠା"
  ],
  "Pickles": [
    "अचार",
    "ଆଚାର"
  ],
  "Other": [
    "अन्य",
    "ଅନ୍ୟ"
  ],
  "Refresh": [
    "फिर देखें",
    "ପୁଣି ଦେଖନ୍ତୁ"
  ],
  "Units": [
    "पैक की संख्या",
    "ପ୍ୟାକ୍ ସଂଖ୍ୟା"
  ],
  "Preferred delivery · IST": [
    "डिलीवरी का पसंदीदा समय · IST",
    "ପସନ୍ଦର ଡେଲିଭରି ସମୟ · IST"
  ],
  "Request delivery time": [
    "इस समय डिलीवरी मांगें",
    "ଏହି ସମୟରେ ଡେଲିଭରି ଅନୁରୋଧ କରନ୍ତୁ"
  ],
  "Confirm time & place order": [
    "समय तय करके ऑर्डर करें",
    "ସମୟ ନିଶ୍ଚିତ କରି ଅର୍ଡର୍ କରନ୍ତୁ"
  ],
  "Edit product / availability": [
    "उत्पाद या उपलब्धता बदलें",
    "ଉତ୍ପାଦ ବା ଉପଲବ୍ଧତା ବଦଳାନ୍ତୁ"
  ],
  "Product purchases & tracking": [
    "उत्पाद खरीद और स्थिति",
    "ଉତ୍ପାଦ କ୍ରୟ ଓ ସ୍ଥିତି"
  ],
  "Product purchases": [
    "खरीदे हुए उत्पाद",
    "କିଣାଯାଇଥିବା ଉତ୍ପାଦ"
  ],
  "Your delivery OTP": [
    "आपका डिलीवरी OTP",
    "ଆପଣଙ୍କ ଡେଲିଭରି OTP"
  ],
  "Kitchen pickup OTP": [
    "खाना लेने का OTP",
    "ଭୋଜନ ନେବା OTP"
  ],
  "Refresh pickup code": [
    "पिकअप कोड फिर देखें",
    "ପିକଅପ୍ କୋଡ୍ ପୁଣି ଦେଖନ୍ତୁ"
  ],
  "Loading pickup code…": [
    "पिकअप कोड आ रहा है…",
    "ପିକଅପ୍ କୋଡ୍ ଆସୁଛି…"
  ],
  "Scheduled delivery:": [
    "डिलीवरी का तय समय:",
    "ନିର୍ଦ୍ଧାରିତ ଡେଲିଭରି ସମୟ:"
  ],
  "Courier:": [
    "डिलीवरी साथी:",
    "ଡେଲିଭରି ସାଥୀ:"
  ],
  "Order history": [
    "पिछले ऑर्डर",
    "ପୂର୍ବ ଅର୍ଡର୍"
  ],
  "Payment breakdown": [
    "भुगतान का विवरण",
    "ଦେୟ ବିବରଣୀ"
  ],
  "Total": [
    "कुल",
    "ମୋଟ"
  ],
  "Food": [
    "भोजन",
    "ଭୋଜନ"
  ],
  "+ delivery": [
    "+ डिलीवरी",
    "+ ଡେଲିଭରି"
  ],
  "+ tax": [
    "+ कर",
    "+ କର"
  ],
  "− discount": [
    "− छूट",
    "− ରିହାତି"
  ],
  "Pay securely": [
    "सुरक्षित भुगतान करें",
    "ସୁରକ୍ଷିତ ଦେୟ କରନ୍ତୁ"
  ],
  "Already paid? Check status": [
    "भुगतान कर दिया? स्थिति देखें",
    "ଦେୟ କରିଛନ୍ତି? ସ୍ଥିତି ଦେଖନ୍ତୁ"
  ],
  "Processing…": [
    "प्रक्रिया चल रही है…",
    "ପ୍ରକ୍ରିୟା ଚାଲିଛି…"
  ],
  "Meal orders & history": [
    "भोजन ऑर्डर और इतिहास",
    "ଭୋଜନ ଅର୍ଡର୍ ଓ ଇତିହାସ"
  ],
  "Back to kitchen →": [
    "रसोई पर वापस जाएं →",
    "ରୋଷେଇଘରକୁ ଫେରନ୍ତୁ →"
  ],
  "Delivery partner workspace": [
    "डिलीवरी साथी का काम",
    "ଡେଲିଭରି ସାଥୀଙ୍କ କାମ"
  ],
  "accepted": [
    "स्वीकार किया",
    "ଗ୍ରହଣ କରାଯାଇଛି"
  ],
  "going to pickup": [
    "खाना लेने जा रहे हैं",
    "ଭୋଜନ ନେବାକୁ ଯାଉଛନ୍ତି"
  ],
  "assigned": [
    "साथी नियुक्त हुआ",
    "ସାଥୀ ନିଯୁକ୍ତ ହୋଇଛନ୍ତି"
  ],
  "failed": [
    "पूरा नहीं हुआ",
    "ସମ୍ପୂର୍ଣ୍ଣ ହୋଇନାହିଁ"
  ],
  "Kitchen review": [
    "माँ की पुष्टि बाकी है",
    "ମା’ଙ୍କ ନିଶ୍ଚିତକରଣ ବାକି ଅଛି"
  ],
  "Customer confirm": [
    "ग्राहक की पुष्टि बाकी है",
    "ଗ୍ରାହକଙ୍କ ନିଶ୍ଚିତକରଣ ବାକି ଅଛି"
  ],
  "Online for nearby offers": [
    "आसपास के ऑर्डर ले रहे हैं",
    "ପାଖର ଅର୍ଡର୍ ଗ୍ରହଣ କରୁଛନ୍ତି"
  ],
  "Offline for new offers": [
    "नए ऑर्डर लेना बंद है",
    "ନୂଆ ଅର୍ଡର୍ ଗ୍ରହଣ ବନ୍ଦ ଅଛି"
  ],
  "Finding your nearby pickups…": [
    "पास के पिकअप खोज रहे हैं…",
    "ପାଖର ପିକଅପ୍ ଖୋଜାଯାଉଛି…"
  ],
  "Payment methods": [
    "भुगतान के तरीके",
    "ଦେୟ ପଦ୍ଧତି"
  ],
  "Online payment needs setup": [
    "ऑनलाइन भुगतान का सेटअप बाकी है",
    "ଅନଲାଇନ୍ ଦେୟ ସେଟଅପ୍ ବାକି ଅଛି"
  ],
  "UPI, cards & net banking": [
    "UPI, कार्ड और नेट बैंकिंग",
    "UPI, କାର୍ଡ ଓ ନେଟ୍ ବ୍ୟାଙ୍କିଂ"
  ],
  "Balance due": [
    "बाकी भुगतान",
    "ବାକି ଦେୟ"
  ],
  "Test checkout": [
    "परीक्षण भुगतान",
    "ପରୀକ୍ଷା ଦେୟ"
  ]
});
Object.assign(uiTranslations, {
  "Show active requests": [
    "सिर्फ चालू अनुरोध देखें",
    "କେବଳ ଚାଲୁ ଅନୁରୋଧ ଦେଖନ୍ତୁ"
  ],
  "Show completed requests & history": [
    "पुराने अनुरोध और इतिहास देखें",
    "ପୂର୍ବ ଅନୁରୋଧ ଓ ଇତିହାସ ଦେଖନ୍ତୁ"
  ],
  "Give this six-digit code to your assigned courier only when handing over the food. GPS is not required.": [
    "खाना देते समय ही यह छह अंक का कोड अपने डिलीवरी साथी को दें। GPS की ज़रूरत नहीं है।",
    "ଭୋଜନ ଦେବା ସମୟରେ ହିଁ ଏହି ଛଅ ଅଙ୍କର କୋଡ୍ ନିଜ ଡେଲିଭରି ସାଥୀଙ୍କୁ ଦିଅନ୍ତୁ। GPS ଦରକାର ନାହିଁ।"
  ],
  "Give this six-digit code to your assigned courier only when the food arrives. GPS is not required. This code confirms delivery, not kitchen pickup.": [
    "खाना मिलने पर ही यह छह अंक का कोड डिलीवरी साथी को दें। GPS की ज़रूरत नहीं है। यह खाना मिलने की पुष्टि करता है।",
    "ଭୋଜନ ମିଳିଲେ ହିଁ ଏହି ଛଅ ଅଙ୍କର କୋଡ୍ ଡେଲିଭରି ସାଥୀଙ୍କୁ ଦିଅନ୍ତୁ। GPS ଦରକାର ନାହିଁ। ଏହା ଭୋଜନ ମିଳିବା ନିଶ୍ଚିତ କରେ।"
  ],
  "Start delivery": [
    "डिलीवरी शुरू करें",
    "ଡେଲିଭରି ଆରମ୍ଭ କରନ୍ତୁ"
  ],
  "Save meal": [
    "भोजन सहेजें",
    "ଭୋଜନ ସଞ୍ଚୟ କରନ୍ତୁ"
  ],
  "Save changes": [
    "बदलाव सहेजें",
    "ପରିବର୍ତ୍ତନ ସଞ୍ଚୟ କରନ୍ତୁ"
  ],
  "Your courier is on the way. Keep your delivery code ready.": [
    "डिलीवरी साथी रास्ते में है। अपना डिलीवरी कोड तैयार रखें।",
    "ଡେଲିଭରି ସାଥୀ ରାସ୍ତାରେ ଅଛନ୍ତି। ନିଜ ଡେଲିଭରି କୋଡ୍ ପ୍ରସ୍ତୁତ ରଖନ୍ତୁ।"
  ],
  "Your kitchen and courier updates appear here.": [
    "रसोई और डिलीवरी की स्थिति यहां देखें।",
    "ରୋଷେଇଘର ଓ ଡେଲିଭରି ସ୍ଥିତି ଏଠାରେ ଦେଖନ୍ତୁ।"
  ],
  "Delivered. You can now rate your food and delivery.": [
    "खाना पहुंच गया। अब भोजन और डिलीवरी को रेटिंग दें।",
    "ଭୋଜନ ପହଞ୍ଚିଛି। ଏବେ ଭୋଜନ ଓ ଡେଲିଭରିକୁ ରେଟିଂ ଦିଅନ୍ତୁ।"
  ],
  "Online payment is not active yet. Your order shows any balance due; do not assume it is paid. Contact Paustik support before paying outside the app.": [
    "ऑनलाइन भुगतान अभी चालू नहीं है। बाकी राशि ऑर्डर में देखें। इसे भुगतान हुआ न मानें। ऐप के बाहर भुगतान करने से पहले Paustik सहायता से पूछें।",
    "ଅନଲାଇନ୍ ଦେୟ ଏବେ ଚାଲୁ ନାହିଁ। ଅର୍ଡର୍‌ରେ ବାକି ରାଶି ଦେଖନ୍ତୁ। ଦେୟ ହୋଇଛି ବୋଲି ଭାବନ୍ତୁ ନାହିଁ। ଆପ୍ ବାହାରେ ଦେୟ କରିବା ପୂର୍ବରୁ Paustik ସହାୟତାକୁ ପଚାରନ୍ତୁ।"
  ],
  "Use Pay securely on an unpaid order. Only the remaining balance after wallet credit is charged. Available methods are shown by Razorpay.": [
    "बाकी भुगतान के लिए सुरक्षित भुगतान करें दबाएं। वॉलेट के बाद बची राशि ही ली जाएगी। Razorpay में उपलब्ध तरीके चुनें।",
    "ବାକି ଦେୟ ପାଇଁ ସୁରକ୍ଷିତ ଦେୟ କରନ୍ତୁ ଦବାନ୍ତୁ। ୱାଲେଟ୍ ପରେ ବାକି ରାଶି ହିଁ ନିଆଯିବ। Razorpay ରେ ଉପଲବ୍ଧ ପଦ୍ଧତି ବାଛନ୍ତୁ।"
  ],
  "Wallet credit and order payments are separate from bank payouts to kitchens and couriers.": [
    "वॉलेट और ऑर्डर भुगतान, रसोई और डिलीवरी साथी के बैंक भुगतान से अलग हैं।",
    "ୱାଲେଟ୍ ଓ ଅର୍ଡର୍ ଦେୟ, ରୋଷେଇଘର ଓ ଡେଲିଭରି ସାଥୀଙ୍କ ବ୍ୟାଙ୍କ ଦେୟଠାରୁ ଅଲଗା।"
  ],
  "Ingredients, separated by commas": [
    "सामग्री, कॉमा लगाकर लिखें",
    "ସାମଗ୍ରୀ, କମା ଦେଇ ଲେଖନ୍ତୁ"
  ],
  "Allergens, if any": [
    "एलर्जी वाली सामग्री, यदि हो",
    "ଆଲର୍ଜି କରୁଥିବା ସାମଗ୍ରୀ ଥିଲେ ଲେଖନ୍ତୁ"
  ],
  "Ingredients · comma separated": [
    "सामग्री, कॉमा लगाकर लिखें",
    "ସାମଗ୍ରୀ, କମା ଦେଇ ଲେଖନ୍ତୁ"
  ],
  "Allergens · list them or enter None declared": [
    "एलर्जी की सामग्री लिखें या None declared लिखें",
    "ଆଲର୍ଜି କରୁଥିବା ସାମଗ୍ରୀ ଲେଖନ୍ତୁ ବା None declared ଲେଖନ୍ତୁ"
  ],
  "Meal component 1": [
    "पहला व्यंजन",
    "ପ୍ରଥମ ଖାଦ୍ୟ"
  ],
  "Meal component 2": [
    "दूसरा व्यंजन",
    "ଦ୍ୱିତୀୟ ଖାଦ୍ୟ"
  ],
  "Meal component 3": [
    "तीसरा व्यंजन",
    "ତୃତୀୟ ଖାଦ୍ୟ"
  ],
  "Expired": [
    "समय समाप्त",
    "ସମୟ ଶେଷ"
  ],
  "Listed for ordering": [
    "ऑर्डर के लिए उपलब्ध",
    "ଅର୍ଡର୍ ପାଇଁ ଉପଲବ୍ଧ"
  ],
  "Not accepting orders": [
    "अभी ऑर्डर नहीं ले रहे",
    "ଏବେ ଅର୍ଡର୍ ନେଉନାହାନ୍ତି"
  ],
  "Listing enabled": [
    "ग्राहकों को दिख रहा है",
    "ଗ୍ରାହକଙ୍କୁ ଦେଖାଯାଉଛି"
  ],
  "Draft / listing disabled": [
    "अभी ग्राहकों को नहीं दिखता",
    "ଏବେ ଗ୍ରାହକଙ୍କୁ ଦେଖାଯାଉନାହିଁ"
  ],
  "Propose ready / delivery time · IST": [
    "तैयार होने या पहुंचाने का समय दें · IST",
    "ପ୍ରସ୍ତୁତି ବା ଡେଲିଭରି ସମୟ ଦିଅନ୍ତୁ · IST"
  ],
  "Suggest another delivery time · IST": [
    "दूसरा डिलीवरी समय सुझाएं · IST",
    "ଅନ୍ୟ ଡେଲିଭରି ସମୟ ପ୍ରସ୍ତାବ ଦିଅନ୍ତୁ · IST"
  ]
});
Object.assign(uiTranslations,{
  "Marketplace": [
    "घर के उत्पाद",
    "ଘରୋଇ ଉତ୍ପାଦ"
  ],
  "Notifications": [
    "सूचनाएं",
    "ସୂଚନା"
  ],
  "Bulk bookings →": [
    "समूह के भोजन →",
    "ଦଳ ପାଇଁ ଭୋଜନ →"
  ],
  "Photos, FSSAI & inspections →": [
    "तस्वीरें, FSSAI और जांच →",
    "ଫଟୋ, FSSAI ଓ ଯାଞ୍ଚ →"
  ],
  "Kitchen location": [
    "रसोई की जगह",
    "ରୋଷେଇଘର ଅବସ୍ଥାନ"
  ],
  "Kitchen pin saved": [
    "रसोई की जगह सहेजी गई",
    "ରୋଷେଇଘର ଅବସ୍ଥାନ ସଞ୍ଚିତ ହୋଇଛି"
  ],
  "Add your kitchen pickup pin": [
    "खाना लेने की जगह जोड़ें",
    "ଭୋଜନ ନେବା ଅବସ୍ଥାନ ଯୋଡ଼ନ୍ତୁ"
  ],
  "Customer delivery area": [
    "ग्राहक का डिलीवरी क्षेत्र",
    "ଗ୍ରାହକଙ୍କ ଡେଲିଭରି ଅଞ୍ଚଳ"
  ],
  "Refresh kitchen pin": [
    "रसोई की जगह फिर सहेजें",
    "ରୋଷେଇଘର ଅବସ୍ଥାନ ପୁଣି ସଞ୍ଚୟ କରନ୍ତୁ"
  ],
  "Use this device location": [
    "इस फोन की जगह चुनें",
    "ଏହି ଫୋନ୍‌ର ଅବସ୍ଥାନ ବାଛନ୍ତୁ"
  ],
  "Base meal · from ₹69": [
    "सादा भोजन · ₹69 से",
    "ସାଧାରଣ ଭୋଜନ · ₹69 ରୁ"
  ],
  "Egg meal · from ₹79": [
    "अंडे का भोजन · ₹79 से",
    "ଅଣ୍ଡା ଭୋଜନ · ₹79 ରୁ"
  ],
  "Cheese meal · from ₹89": [
    "चीज़ भोजन · ₹89 से",
    "ଚିଜ୍ ଭୋଜନ · ₹89 ରୁ"
  ],
  "Chicken meal · ₹99–₹100": [
    "चिकन भोजन · ₹99–₹100",
    "ଚିକେନ୍ ଭୋଜନ · ₹99–₹100"
  ],
  "One-time special · cook only on this selected date": [
    "एक दिन का खास भोजन · सिर्फ चुनी तारीख को बनाएं",
    "ଗୋଟିଏ ଦିନର ବିଶେଷ ଭୋଜନ · କେବଳ ବଛାଯାଇଥିବା ତାରିଖରେ ତିଆରି କରନ୍ତୁ"
  ],
  "For occasional dishes such as biryani on Thursday, Friday or Sunday. Set your own price and 1–3 components. These specials are excluded from subscriptions.": [
    "किसी खास दिन का भोजन, जैसे बिरयानी। अपनी कीमत और 1–3 व्यंजन रखें। यह सदस्यता में शामिल नहीं होगा।",
    "ବିଶେଷ ଦିନର ଭୋଜନ, ଯେପରି ବିରିୟାନି। ନିଜ ମୂଲ୍ୟ ଓ ୧–୩ଟି ଖାଦ୍ୟ ରଖନ୍ତୁ। ଏହା ସବସ୍କ୍ରିପସନ୍‌ରେ ରହିବ ନାହିଁ।"
  ],
  "Breakfast 06:00–10:59 · lunch 11:00–16:59 · dinner 17:00–21:00 IST. Dinner delivery ends by 9 p.m.": [
    "नाश्ता 06:00–10:59 · दोपहर 11:00–16:59 · रात 17:00–21:00 IST। रात 9 बजे तक डिलीवरी।",
    "ଜଳଖିଆ 06:00–10:59 · ମଧ୍ୟାହ୍ନ 11:00–16:59 · ରାତ୍ରି 17:00–21:00 IST। ରାତି ୯ଟା ସୁଦ୍ଧା ଡେଲିଭରି।"
  ],
  "Regular lunch has three components. One-time specials, breakfast and light dinner can have one to three.": [
    "नियमित दोपहर के भोजन में तीन व्यंजन रखें। खास भोजन, नाश्ते और हल्के रात के भोजन में 1–3 व्यंजन रख सकते हैं।",
    "ନିୟମିତ ମଧ୍ୟାହ୍ନ ଭୋଜନରେ ତିନୋଟି ଖାଦ୍ୟ ରଖନ୍ତୁ। ବିଶେଷ ଭୋଜନ, ଜଳଖିଆ ଓ ହାଲୁକା ରାତ୍ରି ଭୋଜନରେ ୧–୩ଟି ଖାଦ୍ୟ ରହିପାରେ।"
  ],
  "Pickup code is available after a courier accepts, until pickup.": [
    "डिलीवरी साथी के स्वीकार करने से खाना लेने तक कोड दिखेगा।",
    "ଡେଲିଭରି ସାଥୀ ଗ୍ରହଣ କରିବାଠାରୁ ଭୋଜନ ନେବା ପର୍ଯ୍ୟନ୍ତ କୋଡ୍ ଦେଖାଯିବ।"
  ],
  "Order updated.": [
    "ऑर्डर की स्थिति बदल गई।",
    "ଅର୍ଡର୍ ସ୍ଥିତି ବଦଳିଛି।"
  ],
  "Product saved.": [
    "उत्पाद सहेजा गया।",
    "ଉତ୍ପାଦ ସଞ୍ଚୟ ହୋଇଛି।"
  ],
  "Sattu, sweets, pickles · product availability and delivery agreements": [
    "सत्तू, मिठाइयां, अचार · उपलब्धता और डिलीवरी समय",
    "ସତ୍ତୁ, ମିଠା, ଆଚାର · ଉପଲବ୍ଧତା ଓ ଡେଲିଭରି ସମୟ"
  ],
  "Agree a delivery time, then check out.": [
    "पहले डिलीवरी का समय तय करें, फिर ऑर्डर करें।",
    "ପ୍ରଥମେ ଡେଲିଭରି ସମୟ ନିଶ୍ଚିତ କରନ୍ତୁ, ତା’ପରେ ଅର୍ଡର୍ କରନ୍ତୁ।"
  ],
  "Kitchen proposals expire after 30 minutes. Availability is checked again at checkout. Cancelled or declined requests take no wallet money.": [
    "माँ का प्रस्ताव 30 मिनट तक मान्य है। ऑर्डर करते समय उपलब्धता फिर जांचेंगे। रद्द अनुरोध पर वॉलेट से पैसे नहीं कटेंगे।",
    "ମା’ଙ୍କ ପ୍ରସ୍ତାବ ୩୦ ମିନିଟ୍ ପର୍ଯ୍ୟନ୍ତ ବୈଧ। ଅର୍ଡର୍ ସମୟରେ ପୁଣି ଉପଲବ୍ଧତା ଯାଞ୍ଚ ହେବ। ବାତିଲ୍ ଅନୁରୋଧରେ ୱାଲେଟ୍‌ରୁ ଟଙ୍କା କଟିବ ନାହିଁ।"
  ],
  "Food rating": [
    "भोजन की रेटिंग",
    "ଭୋଜନ ରେଟିଂ"
  ],
  "Ingredients:": [
    "सामग्री:",
    "ସାମଗ୍ରୀ:"
  ],
  "Allergens:": [
    "एलर्जी की सामग्री:",
    "ଆଲର୍ଜି ସାମଗ୍ରୀ:"
  ],
  "Product details at request": [
    "अनुरोध के समय उत्पाद की जानकारी",
    "ଅନୁରୋଧ ସମୟର ଉତ୍ପାଦ ବିବରଣୀ"
  ],
  "Time agreement history": [
    "समय तय करने का इतिहास",
    "ସମୟ ନିର୍ଦ୍ଧାରଣ ଇତିହାସ"
  ],
  "meals": [
    "भोजन",
    "ଭୋଜନ"
  ],
  "meal units": [
    "भोजन",
    "ଭୋଜନ"
  ],
  "orders": [
    "ऑर्डर",
    "ଅର୍ଡର୍"
  ],
  "km": [
    "किमी",
    "କିମି"
  ],
  "estimate": [
    "अनुमान",
    "ଆନୁମାନିକ"
  ],
  "Your saved area:": [
    "आपकी सहेजी जगह:",
    "ଆପଣଙ୍କ ସଞ୍ଚିତ ଅବସ୍ଥାନ:"
  ],
  "Saved pickup area:": [
    "खाना लेने की सहेजी जगह:",
    "ଭୋଜନ ନେବାର ସଞ୍ଚିତ ଅବସ୍ଥାନ:"
  ],
  "Regular meals start at ₹69 / ₹79 / ₹89 / ₹99; regular chicken is capped at ₹100. One-time specials can use their own price.": [
    "नियमित भोजन ₹69 / ₹79 / ₹89 / ₹99 से। नियमित चिकन अधिकतम ₹100। एक दिन के खास भोजन की अपनी कीमत रख सकते हैं।",
    "ନିୟମିତ ଭୋଜନ ₹69 / ₹79 / ₹89 / ₹99 ରୁ। ନିୟମିତ ଚିକେନ୍ ସର୍ବାଧିକ ₹100। ଗୋଟିଏ ଦିନର ବିଶେଷ ଭୋଜନର ନିଜ ମୂଲ୍ୟ ରଖିପାରିବେ।"
  ]
});
Object.assign(uiTranslations, {Jobs:["डिलीवरी के काम","ଡେଲିଭରି କାମ"],Route:["मेरा रास्ता","ମୋ ରାସ୍ତା"]});
Object.assign(uiTranslations,{
  "Customers": [
    "ग्राहक",
    "ଗ୍ରାହକ"
  ],
  "Mother Kitchens": [
    "माँ की रसोई",
    "ମା’ଙ୍କ ରୋଷେଇଘର"
  ],
  "Delivery Partners": [
    "डिलीवरी साथी",
    "ଡେଲିଭରି ସାଥୀ"
  ],
  "Paustik": [
    "Paustik",
    "ପୌଷ୍ଟିକ"
  ],
  "Made by mothers. Made for your everyday.": [
    "माँ के हाथों से। आपके हर दिन के लिए।",
    "ମା’ଙ୍କ ହାତରେ ତିଆରି। ଆପଣଙ୍କ ପ୍ରତିଦିନ ପାଇଁ।"
  ],
  "Meet Paustik ↗": [
    "Paustik को जानें ↗",
    "ପୌଷ୍ଟିକକୁ ଜାଣନ୍ତୁ ↗"
  ],
  "From a Mother Kitchen to your table": [
    "माँ की रसोई से आपकी थाली तक",
    "ମା’ଙ୍କ ରୋଷେଇଘରୁ ଆପଣଙ୍କ ଥାଳି ପର୍ଯ୍ୟନ୍ତ"
  ],
  "A little home.": [
    "घर का अपनापन।",
    "ଘରର ସେହି ଆପଣାପଣ।"
  ],
  "In every": [
    "हर",
    "ପ୍ରତି"
  ],
  "meal.": [
    "निवाले में।",
    "ଭୋଜନରେ।"
  ],
  "Home-style food, lovingly cooked by mothers in your neighbourhood. Find your everyday comfort, one fresh meal at a time.": [
    "आपके पड़ोस की माताओं के हाथों का प्यार भरा, घर जैसा खाना। हर दिन ताज़ा भोजन और घर का अपनापन।",
    "ଆପଣଙ୍କ ପଡ଼ୋଶୀ ମା’ମାନଙ୍କ ସ୍ନେହଭରା ଘରୋଇ ଭୋଜନ। ପ୍ରତିଦିନ ତାଜା ଖାଦ୍ୟରେ ଘରର ଆପଣାପଣ।"
  ],
  "Find your next meal": [
    "अपना भोजन चुनें",
    "ନିଜ ଭୋଜନ ବାଛନ୍ତୁ"
  ],
  "How Paustik works ↗": [
    "Paustik कैसे काम करता है ↗",
    "ପୌଷ୍ଟିକ କିପରି କାମ କରେ ↗"
  ],
  "Find your neighbourhood flavour": [
    "पड़ोस का स्वाद खोजें",
    "ପଡ଼ୋଶୀଙ୍କ ସ୍ୱାଦ ଖୋଜନ୍ତୁ"
  ],
  "Search a kitchen, cuisine or dish": [
    "रसोई या पसंद का खाना खोजें",
    "ରୋଷେଇଘର ବା ପସନ୍ଦର ଖାଦ୍ୟ ଖୋଜନ୍ତୁ"
  ],
  "Find meals": [
    "भोजन खोजें",
    "ଭୋଜନ ଖୋଜନ୍ତୁ"
  ],
  "Good food. Greater purpose.": [
    "अच्छा खाना। बेहतर अवसर।",
    "ଭଲ ଭୋଜନ। ବଡ଼ ଉଦ୍ଦେଶ୍ୟ।"
  ],
  "Supporting mothers on their entrepreneurial journey.": [
    "माताओं के अपने व्यवसाय की शुरुआत में साथ।",
    "ମା’ମାନଙ୍କ ଉଦ୍ୟୋଗୀ ଯାତ୍ରାରେ ସାଥୀ।"
  ],
  "Home-style": [
    "घर जैसा",
    "ଘର ପରି"
  ],
  "with care": [
    "प्यार से",
    "ଯତ୍ନରେ"
  ],
  "From her kitchen": [
    "माँ की रसोई से",
    "ମା’ଙ୍କ ରୋଷେଇଘରୁ"
  ],
  "A little comfort, made with care.": [
    "हर भोजन में थोड़ा अपनापन।",
    "ପ୍ରତି ଭୋଜନରେ କିଛି ଆପଣାପଣ।"
  ],
  "✳ Thoughtfully prepared": [
    "✳ ध्यान से तैयार",
    "✳ ଯତ୍ନରେ ପ୍ରସ୍ତୁତ"
  ],
  "♡ Mother-led kitchens": [
    "♡ माताओं की रसोई",
    "♡ ମା’ମାନଙ୍କ ରୋଷେଇଘର"
  ],
  "◷ Fits your everyday": [
    "◷ हर दिन के लिए",
    "◷ ପ୍ରତିଦିନ ପାଇଁ"
  ],
  "⌂ A neighbourhood connection": [
    "⌂ अपने पड़ोस से जुड़ें",
    "⌂ ନିଜ ପଡ଼ୋଶୀଙ୍କ ସହ ସମ୍ପର୍କ"
  ],
  "Your daily dose of comfort": [
    "हर दिन घर का स्वाद",
    "ପ୍ରତିଦିନ ଘରର ସ୍ୱାଦ"
  ],
  "Choose your kitchen.": [
    "अपनी रसोई चुनें।",
    "ନିଜ ରୋଷେଇଘର ବାଛନ୍ତୁ।"
  ],
  "Find your kind of food.": [
    "अपनी पसंद का खाना पाएं।",
    "ନିଜ ପସନ୍ଦର ଭୋଜନ ପାଆନ୍ତୁ।"
  ],
  "A little everyday comfort.": [
    "हर दिन थोड़ा अपनापन।",
    "ପ୍ରତିଦିନ କିଛି ଆପଣାପଣ।"
  ],
  "Choose an available meal when you need it. No subscription required.": [
    "ज़रूरत के समय उपलब्ध भोजन चुनें। सदस्यता ज़रूरी नहीं।",
    "ଦରକାର ସମୟରେ ଉପଲବ୍ଧ ଭୋଜନ ବାଛନ୍ତୁ। ସବସ୍କ୍ରିପସନ୍ ଦରକାର ନାହିଁ।"
  ],
  "Explore one-time meals": [
    "एक बार का भोजन देखें",
    "ଏକ ଥରର ଭୋଜନ ଦେଖନ୍ତୁ"
  ],
  "Make it a routine": [
    "हर दिन की योजना",
    "ପ୍ରତିଦିନର ଯୋଜନା"
  ],
  "Your week, a little easier.": [
    "आपका सप्ताह, थोड़ा आसान।",
    "ଆପଣଙ୍କ ସପ୍ତାହ, କିଛି ସହଜ।"
  ],
  "Find your favourite Mother Kitchen and plan 3–7 meal days at a time.": [
    "अपनी पसंद की माँ की रसोई चुनें और 3–7 दिन का भोजन तय करें।",
    "ପସନ୍ଦର ମା’ଙ୍କ ରୋଷେଇଘର ବାଛି ୩–୭ ଦିନର ଭୋଜନ ଯୋଜନା କରନ୍ତୁ।"
  ],
  "Explore meal subscriptions": [
    "भोजन की योजनाएं देखें",
    "ଭୋଜନ ଯୋଜନା ଦେଖନ୍ତୁ"
  ],
  "Find your flavour": [
    "अपना स्वाद खोजें",
    "ନିଜ ସ୍ୱାଦ ଖୋଜନ୍ତୁ"
  ],
  "Something that feels like home.": [
    "कुछ ऐसा, जो घर जैसा लगे।",
    "ଏମିତି କିଛି, ଯାହା ଘର ପରି ଲାଗେ।"
  ],
  "Browse breakfast, lunch and light dinner. Check each kitchen’s latest menu.": [
    "नाश्ता, दोपहर और हल्का रात का भोजन देखें। हर रसोई का नया मेन्यू जांचें।",
    "ଜଳଖିଆ, ମଧ୍ୟାହ୍ନ ଓ ହାଲୁକା ରାତ୍ରି ଭୋଜନ ଦେଖନ୍ତୁ। ପ୍ରତି ରୋଷେଇଘରର ନୂଆ ମେନୁ ଯାଞ୍ଚ କରନ୍ତୁ।"
  ],
  "Discover Mother Kitchens": [
    "माँ की रसोई खोजें",
    "ମା’ଙ୍କ ରୋଷେଇଘର ଖୋଜନ୍ତୁ"
  ],
  "Meal inspiration pictured. Actual dishes and availability vary by kitchen.": [
    "तस्वीरें उदाहरण हैं। असली व्यंजन और उपलब्धता रसोई के अनुसार बदलते हैं।",
    "ଛବିଗୁଡ଼ିକ ଉଦାହରଣ। ପ୍ରକୃତ ଭୋଜନ ଓ ଉପଲବ୍ଧତା ରୋଷେଇଘର ଅନୁଯାୟୀ ବଦଳେ।"
  ],
  "Simple, clear starting prices": [
    "आसान और स्पष्ट शुरुआती कीमतें",
    "ସହଜ ଓ ସ୍ପଷ୍ଟ ଆରମ୍ଭ ମୂଲ୍ୟ"
  ],
  "Find the menu that’s right for you.": [
    "अपने लिए सही मेन्यू चुनें।",
    "ନିଜ ପାଇଁ ଠିକ୍ ମେନୁ ବାଛନ୍ତୁ।"
  ],
  "Food price per serving. Delivery and the total are shown in the app.": [
    "प्रति भोजन की कीमत। डिलीवरी शुल्क और कुल राशि ऐप में दिखेंगे।",
    "ପ୍ରତି ଭୋଜନର ମୂଲ୍ୟ। ଡେଲିଭରି ଦେୟ ଓ ମୋଟ ରାଶି ଆପ୍‌ରେ ଦେଖାଯିବ।"
  ],
  "Less planning. More living.": [
    "कम चिंता। आसान दिन।",
    "କମ୍ ଚିନ୍ତା। ସହଜ ଦିନ।"
  ],
  "Your next meal, made simple.": [
    "अगला भोजन, आसानी से।",
    "ପରବର୍ତ୍ତୀ ଭୋଜନ, ସହଜରେ।"
  ],
  "Find your comfort.": [
    "घर का स्वाद खोजें।",
    "ଘରର ସ୍ୱାଦ ଖୋଜନ୍ତୁ।"
  ],
  "Discover the mothers cooking near you and explore their available menus.": [
    "पास की माताओं की रसोई और उनके उपलब्ध मेन्यू देखें।",
    "ପାଖରେ ରୋଷେଇ କରୁଥିବା ମା’ମାନଙ୍କୁ ଓ ତାଙ୍କ ଉପଲବ୍ଧ ମେନୁ ଦେଖନ୍ତୁ।"
  ],
  "Make it your routine.": [
    "इसे हर दिन का हिस्सा बनाएं।",
    "ଏହାକୁ ପ୍ରତିଦିନର ଅଂଶ କରନ୍ତୁ।"
  ],
  "Choose a one-time meal or reserve 3–7 days from your favourite kitchen.": [
    "एक बार का भोजन लें या पसंद की रसोई से 3–7 दिन बुक करें।",
    "ଏକ ଥରର ଭୋଜନ ନିଅନ୍ତୁ ବା ପସନ୍ଦର ରୋଷେଇଘରୁ ୩–୭ ଦିନ ବୁକ୍ କରନ୍ତୁ।"
  ],
  "Follow it to your door.": [
    "दरवाज़े तक स्थिति देखें।",
    "ଘର ଦ୍ୱାର ପର୍ଯ୍ୟନ୍ତ ସ୍ଥିତି ଦେଖନ୍ତୁ।"
  ],
  "Check preparation, pickup and delivery updates in your app.": [
    "ऐप में तैयारी, पिकअप और डिलीवरी की स्थिति देखें।",
    "ଆପ୍‌ରେ ପ୍ରସ୍ତୁତି, ପିକଅପ୍ ଓ ଡେଲିଭରି ସ୍ଥିତି ଦେଖନ୍ତୁ।"
  ],
  "Made with care.": [
    "प्यार से बनाया।",
    "ଯତ୍ନରେ ତିଆରି।"
  ],
  "Shared with love.": [
    "अपनापन परोसा।",
    "ସ୍ନେହରେ ପରିବେଷିତ।"
  ],
  "Her recipes. Her own beginning.": [
    "उनके व्यंजन। उनकी नई शुरुआत।",
    "ତାଙ୍କ ରୋଷେଇ। ତାଙ୍କ ନିଜ ଆରମ୍ଭ।"
  ],
  "Paustik for Mother Kitchen Partners": [
    "माँ की रसोई के साथ Paustik",
    "ମା’ଙ୍କ ରୋଷେଇଘର ସହ ପୌଷ୍ଟିକ"
  ],
  "Behind every kitchen,": [
    "हर रसोई के पीछे,",
    "ପ୍ରତି ରୋଷେଇଘର ପଛରେ,"
  ],
  "a mother with a dream.": [
    "एक माँ का सपना।",
    "ଜଣେ ମା’ଙ୍କ ସ୍ୱପ୍ନ।"
  ],
  "Turn your cooking into an opportunity, close to home. Share your menu with your neighbourhood, manage the orders you can take, and build your own food business.": [
    "अपनी रसोई से नया अवसर बनाएं। पड़ोस में मेन्यू साझा करें, अपनी क्षमता के अनुसार ऑर्डर लें और अपना भोजन व्यवसाय शुरू करें।",
    "ନିଜ ରୋଷେଇରୁ ନୂଆ ସୁଯୋଗ ସୃଷ୍ଟି କରନ୍ତୁ। ପଡ଼ୋଶୀଙ୍କ ସହ ମେନୁ ବାଣ୍ଟନ୍ତୁ, ନିଜ କ୍ଷମତା ଅନୁଯାୟୀ ଅର୍ଡର୍ ନିଅନ୍ତୁ ଓ ନିଜ ଖାଦ୍ୟ ବ୍ୟବସାୟ ଆରମ୍ଭ କରନ୍ତୁ।"
  ],
  "Good food creates connections. Together, we can create more opportunities for mothers.": [
    "अच्छा खाना लोगों को जोड़ता है। मिलकर माताओं के लिए नए अवसर बनाएं।",
    "ଭଲ ଖାଦ୍ୟ ସମ୍ପର୍କ ଗଢ଼େ। ଏକାଠି ମା’ମାନଙ୍କ ପାଇଁ ନୂଆ ସୁଯୋଗ ସୃଷ୍ଟି କରିବା।"
  ],
  "Become a Mother Kitchen Partner ↗": [
    "माँ की रसोई के साथी बनें ↗",
    "ମା’ଙ୍କ ରୋଷେଇଘର ସାଥୀ ହୁଅନ୍ତୁ ↗"
  ],
  "Paustik for Delivery Partners": [
    "डिलीवरी साथियों के लिए Paustik",
    "ଡେଲିଭରି ସାଥୀଙ୍କ ପାଇଁ ପୌଷ୍ଟିକ"
  ],
  "Deliver nearby.": [
    "अपने आसपास पहुंचाएं।",
    "ନିଜ ପାଖରେ ପହଞ୍ଚାନ୍ତୁ।"
  ],
  "Be part of something good.": [
    "एक अच्छे काम के साथी बनें।",
    "ଏକ ଭଲ କାମର ସାଥୀ ହୁଅନ୍ତୁ।"
  ],
  "Connect local kitchens with their neighbours. Find pickup opportunities, follow your deliveries and see your earning estimates in the app.": [
    "पास की रसोई को पड़ोस से जोड़ें। पिकअप के अवसर, डिलीवरी की स्थिति और अनुमानित कमाई ऐप में देखें।",
    "ପାଖର ରୋଷେଇଘରକୁ ପଡ଼ୋଶୀଙ୍କ ସହ ଯୋଡ଼ନ୍ତୁ। ପିକଅପ୍ ସୁଯୋଗ, ଡେଲିଭରି ସ୍ଥିତି ଓ ଆନୁମାନିକ ରୋଜଗାର ଆପ୍‌ରେ ଦେଖନ୍ତୁ।"
  ],
  "Become a Delivery Partner ↗": [
    "डिलीवरी साथी बनें ↗",
    "ଡେଲିଭରି ସାଥୀ ହୁଅନ୍ତୁ ↗"
  ],
  "A little home. In your pocket.": [
    "घर का अपनापन। अब आपकी जेब में।",
    "ଘରର ଆପଣାପଣ। ଏବେ ଆପଣଙ୍କ ପକେଟ୍‌ରେ।"
  ],
  "Your everyday comfort,": [
    "हर दिन का अपनापन,",
    "ପ୍ରତିଦିନର ଆପଣାପଣ,"
  ],
  "wherever you are.": [
    "आप जहां भी हों।",
    "ଆପଣ ଯେଉଁଠି ଥାଆନ୍ତୁ।"
  ],
  "Find nearby Mother Kitchens, choose your meals and follow every order. Your Paustik day, all in one place.": [
    "पास की माँ की रसोई खोजें, भोजन चुनें और हर ऑर्डर की स्थिति देखें। सब कुछ एक जगह।",
    "ପାଖର ମା’ଙ୍କ ରୋଷେଇଘର ଖୋଜନ୍ତୁ, ଭୋଜନ ବାଛନ୍ତୁ ଓ ପ୍ରତି ଅର୍ଡର୍ ସ୍ଥିତି ଦେଖନ୍ତୁ। ସବୁକିଛି ଗୋଟିଏ ସ୍ଥାନରେ।"
  ],
  "For Android · direct download": [
    "Android के लिए · सीधे डाउनलोड करें",
    "Android ପାଇଁ · ସିଧା ଡାଉନଲୋଡ୍"
  ],
  "Download the app": [
    "ऐप डाउनलोड करें",
    "ଆପ୍ ଡାଉନଲୋଡ୍ କରନ୍ତୁ"
  ],
  "For iPhone & web": [
    "iPhone और वेब के लिए",
    "iPhone ଓ ୱେବ୍ ପାଇଁ"
  ],
  "Add to Home Screen": [
    "होम स्क्रीन पर जोड़ें",
    "ହୋମ୍ ସ୍କ୍ରିନ୍‌ରେ ଯୋଡ଼ନ୍ତୁ"
  ],
  "Android v1.4.1 · Android 7 or newer. On iPhone, install the web app from Safari.": [
    "Android v1.4.1 · Android 7 या नया। iPhone पर Safari से वेब ऐप इंस्टॉल करें।",
    "Android v1.4.1 · Android 7 ବା ନୂଆ। iPhone ରେ Safari ରୁ ୱେବ୍ ଆପ୍ ଇନଷ୍ଟଲ୍ କରନ୍ତୁ।"
  ],
  "Prefer your browser? Open the web app →": [
    "ब्राउज़र में इस्तेमाल करें →",
    "ବ୍ରାଉଜର୍‌ରେ ବ୍ୟବହାର କରନ୍ତୁ →"
  ],
  "Take Paustik with you": [
    "Paustik को साथ रखें",
    "ପୌଷ୍ଟିକକୁ ସାଥିରେ ରଖନ୍ତୁ"
  ],
  "Scan to get": [
    "स्कैन करके पाएं",
    "ସ୍କାନ୍ କରି ପାଆନ୍ତୁ"
  ],
  "the app.": [
    "अपना ऐप।",
    "ନିଜ ଆପ୍।"
  ],
  "Android download": [
    "Android डाउनलोड",
    "Android ଡାଉନଲୋଡ୍"
  ],
  "iPhone Home Screen install": [
    "iPhone होम स्क्रीन पर जोड़ें",
    "iPhone ହୋମ୍ ସ୍କ୍ରିନ୍‌ରେ ଯୋଡ଼ନ୍ତୁ"
  ],
  "Open installation guide ↗": [
    "इंस्टॉल करने का तरीका ↗",
    "ଇନଷ୍ଟଲ୍ କରିବା ପଦ୍ଧତି ↗"
  ],
  "Scan with your phone’s camera · paustik.in/install": [
    "फोन के कैमरे से स्कैन करें · paustik.in/install",
    "ଫୋନ୍ କ୍ୟାମେରାରେ ସ୍କାନ୍ କରନ୍ତୁ · paustik.in/install"
  ],
  "A little more clarity": [
    "कुछ और जानकारी",
    "ଆଉ କିଛି ଜାଣନ୍ତୁ"
  ],
  "A few things you may be wondering.": [
    "आपके कुछ सवाल।",
    "ଆପଣଙ୍କ କିଛି ପ୍ରଶ୍ନ।"
  ],
  "Can I order just one meal?": [
    "क्या मैं एक बार का भोजन ले सकता हूँ?",
    "ମୁଁ କେବଳ ଏକ ଥରର ଭୋଜନ ନେଇପାରିବି କି?"
  ],
  "Yes. Choose One-time meals in the app to see published dishes and available servings. A new booking needs an eligible delivery partner online for that kitchen.": [
    "हाँ। ऐप में एक बार का भोजन चुनें। नए ऑर्डर के लिए उस रसोई में उपयुक्त डिलीवरी साथी ऑनलाइन होना चाहिए।",
    "ହଁ। ଆପ୍‌ରେ ଏକ ଥରର ଭୋଜନ ବାଛନ୍ତୁ। ନୂଆ ଅର୍ଡର୍ ପାଇଁ ସେହି ରୋଷେଇଘରର ଉପଯୁକ୍ତ ଡେଲିଭରି ସାଥୀ ଅନଲାଇନ୍ ରହିବା ଆବଶ୍ୟକ।"
  ],
  "How do meal subscriptions work?": [
    "भोजन सदस्यता कैसे काम करती है?",
    "ଭୋଜନ ସବସ୍କ୍ରିପସନ୍ କିପରି କାମ କରେ?"
  ],
  "Choose 3–7 different meal days from one Mother Kitchen within a week. Review your food, delivery and wallet totals before reserving. Renew manually when you’re ready.": [
    "एक सप्ताह में एक रसोई से 3–7 अलग दिन चुनें। भोजन, डिलीवरी और वॉलेट राशि जांचकर बुक करें। अगला सप्ताह स्वयं नवीनीकृत करें।",
    "ଗୋଟିଏ ସପ୍ତାହରେ ଗୋଟିଏ ରୋଷେଇଘରୁ ୩–୭ଟି ଭିନ୍ନ ଦିନ ବାଛନ୍ତୁ। ଭୋଜନ, ଡେଲିଭରି ଓ ୱାଲେଟ୍ ରାଶି ଯାଞ୍ଚ କରି ବୁକ୍ କରନ୍ତୁ। ପରବର୍ତ୍ତୀ ସପ୍ତାହ ନିଜେ ନବୀକରଣ କରନ୍ତୁ।"
  ],
  "Will a kitchen deliver to my neighbourhood?": [
    "क्या रसोई मेरे इलाके में पहुंचाएगी?",
    "ରୋଷେଇଘର ମୋ ଅଞ୍ଚଳରେ ପହଞ୍ଚାଇବ କି?"
  ],
  "Set your delivery pin in the app. Paustik checks the kitchen’s 25 km delivery area and shows current booking availability. Existing subscribed deliveries remain scheduled when partners go offline.": [
    "ऐप में डिलीवरी की जगह सहेजें। Paustik रसोई का 25 किमी क्षेत्र जांचता है। डिलीवरी साथी ऑफलाइन होने पर पहले से बुक भोजन का समय बना रहता है।",
    "ଆପ୍‌ରେ ଡେଲିଭରି ଅବସ୍ଥାନ ସଞ୍ଚୟ କରନ୍ତୁ। ପୌଷ୍ଟିକ ରୋଷେଇଘରର ୨୫ କିମି ଅଞ୍ଚଳ ଯାଞ୍ଚ କରେ। ସାଥୀ ଅଫଲାଇନ୍ ହେଲେ ପୂର୍ବ ବୁକ୍ ଭୋଜନର ନିର୍ଦ୍ଧାରିତ ସମୟ ରହିଥାଏ।"
  ],
  "How can I join as a Mother Kitchen Partner?": [
    "माँ की रसोई का साथी कैसे बनें?",
    "ମା’ଙ୍କ ରୋଷେଇଘର ସାଥୀ କିପରି ହେବି?"
  ],
  "Create a Mother account": [
    "माँ का खाता बनाएं",
    "ମା’ଙ୍କ ଖାତା ଖୋଲନ୍ତୁ"
  ],
  ", share your cooking specialties and kitchen details, then complete the approval steps shown in your workspace.": [
    ", अपने व्यंजन और रसोई की जानकारी भरें, फिर कार्यक्षेत्र में दिखाए मंज़ूरी के चरण पूरे करें।",
    ", ନିଜ ରୋଷେଇ ଓ ରୋଷେଇଘର ବିବରଣୀ ଦିଅନ୍ତୁ, ତା’ପରେ ଦେଖାଯାଇଥିବା ଅନୁମୋଦନ ପଦକ୍ଷେପ ପୂରା କରନ୍ତୁ।"
  ],
  "A little home in every meal.": [
    "हर भोजन में घर का अपनापन।",
    "ପ୍ରତି ଭୋଜନରେ ଘରର ଆପଣାପଣ।"
  ],
  "Find your Mother Kitchen ↗": [
    "अपनी माँ की रसोई खोजें ↗",
    "ନିଜ ମା’ଙ୍କ ରୋଷେଇଘର ଖୋଜନ୍ତୁ ↗"
  ],
  "Made for the way you eat": [
    "आपकी पसंद के अनुसार",
    "ଆପଣଙ୍କ ପସନ୍ଦ ଅନୁଯାୟୀ"
  ],
  "What’s waiting for you": [
    "आपके लिए क्या है",
    "ଆପଣଙ୍କ ପାଇଁ କ’ଣ ଅଛି"
  ],
  "on the Paustik app?": [
    "Paustik ऐप में?",
    "ପୌଷ୍ଟିକ ଆପ୍‌ରେ?"
  ],
  "Everyday meals, occasional cravings and homemade favourites, all close to home.": [
    "हर दिन का भोजन और घर के पसंदीदा व्यंजन, आपके पास।",
    "ପ୍ରତିଦିନର ଭୋଜନ ଓ ପସନ୍ଦର ଘରୋଇ ଖାଦ୍ୟ, ଆପଣଙ୍କ ପାଖରେ।"
  ],
  "Any day you choose.": [
    "जिस दिन आप चाहें।",
    "ଆପଣ ଯେଉଁ ଦିନ ଚାହାନ୍ତି।"
  ],
  "Find your next meal →": [
    "अपना भोजन चुनें →",
    "ନିଜ ଭୋଜନ ବାଛନ୍ତୁ →"
  ],
  "Illustrative app preview": [
    "ऐप का उदाहरण",
    "ଆପ୍‌ର ଉଦାହରଣ"
  ],
  "One-time specials": [
    "एक दिन के खास व्यंजन",
    "ଗୋଟିଏ ଦିନର ବିଶେଷ ଖାଦ୍ୟ"
  ],
  "Offers & wallet": [
    "ऑफ़र और वॉलेट",
    "ଅଫର୍ ଓ ୱାଲେଟ୍"
  ],
  "Order tracking": [
    "ऑर्डर की स्थिति",
    "ଅର୍ଡର୍ ସ୍ଥିତି"
  ],
  "Meet the mothers behind your meals": [
    "अपने भोजन की माताओं से मिलें",
    "ନିଜ ଭୋଜନ ପ୍ରସ୍ତୁତ କରୁଥିବା ମା’ମାନଙ୍କୁ ଜାଣନ୍ତୁ"
  ],
  "Local kitchens. Familiar flavours.": [
    "पास की रसोई। अपना सा स्वाद।",
    "ପାଖର ରୋଷେଇଘର। ଚିହ୍ନା ସ୍ୱାଦ।"
  ],
  "Explore published dishes and food ratings from completed orders. Set your delivery location in the app to check availability.": [
    "उपलब्ध व्यंजन और पिछले ऑर्डर की रेटिंग देखें। उपलब्धता जांचने के लिए ऐप में डिलीवरी की जगह सहेजें।",
    "ଉପଲବ୍ଧ ଭୋଜନ ଓ ପୂର୍ବ ଅର୍ଡର୍‌ର ରେଟିଂ ଦେଖନ୍ତୁ। ଉପଲବ୍ଧତା ଯାଞ୍ଚ ପାଇଁ ଆପ୍‌ରେ ଡେଲିଭରି ଅବସ୍ଥାନ ସଞ୍ଚୟ କରନ୍ତୁ।"
  ],
  "View kitchen →": [
    "रसोई देखें →",
    "ରୋଷେଇଘର ଦେଖନ୍ତୁ →"
  ],
  "By": [
    "द्वारा",
    "ଦ୍ୱାରା"
  ],
  "Your neighbourhood’s next favourite.": [
    "आपके पड़ोस का नया पसंदीदा स्वाद।",
    "ଆପଣଙ୍କ ପଡ଼ୋଶୀଙ୍କ ନୂଆ ପସନ୍ଦର ସ୍ୱାଦ।"
  ],
  "Open the app to discover available kitchens and menus for your delivery area.": [
    "अपने इलाके की रसोई और मेन्यू के लिए ऐप खोलें।",
    "ନିଜ ଅଞ୍ଚଳର ରୋଷେଇଘର ଓ ମେନୁ ପାଇଁ ଆପ୍ ଖୋଲନ୍ତୁ।"
  ],
  "Find Mother Kitchens →": [
    "माँ की रसोई खोजें →",
    "ମା’ଙ୍କ ରୋଷେଇଘର ଖୋଜନ୍ତୁ →"
  ],
  "Food photography is illustrative. Kitchen profile images and listed dishes come from partners.": [
    "भोजन की तस्वीरें उदाहरण हैं। रसोई की तस्वीरें और सूचीबद्ध व्यंजन साझेदार देते हैं।",
    "ଭୋଜନ ଛବିଗୁଡ଼ିକ ଉଦାହରଣ। ରୋଷେଇଘର ଛବି ଓ ତାଲିକାଭୁକ୍ତ ଖାଦ୍ୟ ସାଥୀମାନେ ଦିଅନ୍ତି।"
  ],
  "by Paustik": [
    "Paustik द्वारा",
    "ପୌଷ୍ଟିକ ଦ୍ୱାରା"
  ],
  "Your cooking.": [
    "आपके हाथों का खाना।",
    "ଆପଣଙ୍କ ହାତର ଭୋଜନ।"
  ],
  "Their school lunch.": [
    "बच्चों का स्कूल लंच।",
    "ପିଲାଙ୍କ ସ୍କୁଲ୍ ଭୋଜନ।"
  ],
  "Home-packed tiffins, collected from you and handed to school reception before lunch.": [
    "घर से पैक टिफिन लेकर, दोपहर के भोजन से पहले स्कूल रिसेप्शन तक।",
    "ଘରେ ପ୍ୟାକ୍ ଟିଫିନ୍ ନେଇ ମଧ୍ୟାହ୍ନ ଭୋଜନ ପୂର୍ବରୁ ସ୍କୁଲ୍ ରିସେପସନ୍‌ରେ ପହଞ୍ଚାଯାଏ।"
  ],
  "Explore school tiffins": [
    "स्कूल टिफिन देखें",
    "ସ୍କୁଲ୍ ଟିଫିନ୍ ଦେଖନ୍ତୁ"
  ],
  "Request school pickup": [
    "स्कूल पिकअप मांगें",
    "ସ୍କୁଲ୍ ପିକଅପ୍ ଅନୁରୋଧ କରନ୍ତୁ"
  ],
  "at reception": [
    "रिसेप्शन पर",
    "ରିସେପସନ୍‌ରେ"
  ],
  "School": [
    "स्कूल",
    "ସ୍କୁଲ୍"
  ],
  "Home → Reception → Lunch": [
    "घर → रिसेप्शन → भोजन",
    "ଘର → ରିସେପସନ୍ → ଭୋଜନ"
  ],
  "Homemade care, delivered nearby.": [
    "घर का प्यार, आपके आसपास।",
    "ଘରର ସ୍ନେହ, ଆପଣଙ୍କ ପାଖରେ।"
  ],
  "How it works": [
    "कैसे काम करता है",
    "କିପରି କାମ କରେ"
  ],
  "Explore our website": ["हमारी वेबसाइट देखें", "ଆମ ୱେବସାଇଟ୍ ଦେଖନ୍ତୁ"],
  "Back to top": ["ऊपर जाएँ", "ଉପରକୁ ଯାଆନ୍ତୁ"],
  "Open paustik.in in your browser.": ["अपने ब्राउज़र में paustik.in खोलें।", "ଆପଣଙ୍କ ବ୍ରାଉଜରରେ paustik.in ଖୋଲନ୍ତୁ।"],
  "Find Mother Kitchens": [
    "माँ की रसोई खोजें",
    "ମା’ଙ୍କ ରୋଷେଇଘର ଖୋଜନ୍ତୁ"
  ],
  "ScooFoo school tiffins": [
    "ScooFoo स्कूल टिफिन",
    "ScooFoo ସ୍କୁଲ୍ ଟିଫିନ୍"
  ],
  "Meals for a group": [
    "समूह के लिए भोजन",
    "ଦଳ ପାଇଁ ଭୋଜନ"
  ],
  "Learn more": [
    "और जानें",
    "ଅଧିକ ଜାଣନ୍ତୁ"
  ],
  "Help & support": [
    "मदद और सहायता",
    "ସହାୟତା"
  ],
  "Ordering policies": [
    "ऑर्डर के नियम",
    "ଅର୍ଡର୍ ନିୟମ"
  ],
  "Chat on WhatsApp": [
    "WhatsApp पर बात करें",
    "WhatsApp ରେ କଥା ହୁଅନ୍ତୁ"
  ],
  "For Mother Kitchens": [
    "माँ की रसोई के लिए",
    "ମା’ଙ୍କ ରୋଷେଇଘର ପାଇଁ"
  ],
  "Become a Mother Kitchen Partner": [
    "माँ की रसोई के साथी बनें",
    "ମା’ଙ୍କ ରୋଷେଇଘର ସାଥୀ ହୁଅନ୍ତୁ"
  ],
  "Kitchen workspace": [
    "रसोई का काम",
    "ରୋଷେଇଘର କାମ"
  ],
  "For delivery partners": [
    "डिलीवरी साथियों के लिए",
    "ଡେଲିଭରି ସାଥୀଙ୍କ ପାଇଁ"
  ],
  "Become a Delivery Partner": [
    "डिलीवरी साथी बनें",
    "ଡେଲିଭରି ସାଥୀ ହୁଅନ୍ତୁ"
  ],
  "Delivery workspace": [
    "डिलीवरी का काम",
    "ଡେଲିଭରି କାମ"
  ],
  "Social links": [
    "सोशल मीडिया",
    "ସୋସିଆଲ୍ ମିଡିଆ"
  ],
  "↓ Download for Android": [
    "↓ Android के लिए डाउनलोड",
    "↓ Android ପାଇଁ ଡାଉନଲୋଡ୍"
  ],
  "Direct APK · v1.4.1": [
    "सीधा APK · v1.4.1",
    "ସିଧା APK · v1.4.1"
  ],
  "＋ Install the web app": [
    "＋ वेब ऐप इंस्टॉल करें",
    "＋ ୱେବ୍ ଆପ୍ ଇନଷ୍ଟଲ୍ କରନ୍ତୁ"
  ],
  "iPhone & browser": [
    "iPhone और ब्राउज़र",
    "iPhone ଓ ବ୍ରାଉଜର୍"
  ],
  "© 2026 Paustik. All rights reserved.": [
    "© 2026 Paustik. सर्वाधिकार सुरक्षित।",
    "© 2026 ପୌଷ୍ଟିକ। ସମସ୍ତ ଅଧିକାର ସଂରକ୍ଷିତ।"
  ],
  "Watch the Paustik story": [
    "Paustik की कहानी देखें",
    "ପୌଷ୍ଟିକର କାହାଣୀ ଦେଖନ୍ତୁ"
  ],
  "Paustik’s illustrated introduction. App scenes include sample data.": [
    "Paustik का परिचय। ऐप के दृश्यों में उदाहरण डेटा है।",
    "ପୌଷ୍ଟିକର ପରିଚୟ। ଆପ୍ ଦୃଶ୍ୟରେ ଉଦାହରଣ ତଥ୍ୟ ଅଛି।"
  ],
  "No active orders": [
    "अभी कोई चालू ऑर्डर नहीं है",
    "ଏବେ କୌଣସି ଚାଲୁ ଅର୍ଡର୍ ନାହିଁ"
  ],
  "Your new orders will appear here. Previous orders are in history below.": [
    "नए ऑर्डर यहां दिखेंगे। पुराने ऑर्डर नीचे इतिहास में हैं।",
    "ନୂଆ ଅର୍ଡର୍ ଏଠାରେ ଦେଖାଯିବ। ପୁରୁଣା ଅର୍ଡର୍ ତଳେ ଇତିହାସରେ ଅଛି।"
  ],
  "Completed and cancelled orders": [
    "पूरे और रद्द किए गए ऑर्डर",
    "ସମ୍ପୂର୍ଣ୍ଣ ଓ ବାତିଲ୍ ଅର୍ଡର୍"
  ]
});
Object.assign(uiTranslations,{"Search a kitchen, cuisine or dish":["रसोई, व्यंजन या पकवान खोजें","ରୋଷେଇଘର, ଖାଦ୍ୟ ପ୍ରକାର ବା ପଦ ଖୋଜନ୍ତୁ"],"Hi! Ask me how to find meals, reserve days, track orders or use your Paustik workspace. Type, or use voice input on a supported browser.":["नमस्ते! भोजन ढूँढने, दिन बुक करने, ऑर्डर देखने या अपना Paustik खाता इस्तेमाल करने के बारे में पूछें। नीचे लिखें या समर्थित ब्राउज़र में बोलें।","ନମସ୍କାର! ଭୋଜନ ଖୋଜିବା, ଦିନ ବୁକ୍ କରିବା, ଅର୍ଡର୍ ଦେଖିବା ବା ପୌଷ୍ଟିକ ବ୍ୟବହାର ବିଷୟରେ ପଚାରନ୍ତୁ। ତଳେ ଲେଖନ୍ତୁ ବା ସମର୍ଥିତ ବ୍ରାଉଜରରେ କହନ୍ତୁ।"],"Guided help · voice & text":["निर्देशित सहायता · आवाज़ और टेक्स्ट","ମାର୍ଗଦର୍ଶନ · ସ୍ୱର ଓ ଲେଖା"],"Live AI · voice & text":["लाइव AI · आवाज़ और टेक्स्ट","ଲାଇଭ୍ AI · ସ୍ୱର ଓ ଲେଖା"],"Your workspace links":["आपके काम के लिंक","ଆପଣଙ୍କ କାର୍ଯ୍ୟ ଲିଙ୍କ୍"],"Ask a Paustik question…":["Paustik से सवाल पूछें…","ପୌଷ୍ଟିକକୁ ପ୍ରଶ୍ନ ପଚାରନ୍ତୁ…"],"🎙 Talk to Paustik":["🎙 Paustik से बोलें","🎙 ପୌଷ୍ଟିକ ସହ କଥା ହୁଅନ୍ତୁ"],"■ Stop listening":["■ सुनना बंद करें","■ ଶୁଣିବା ବନ୍ଦ କରନ୍ତୁ"],"Read reply aloud":["जवाब सुनें","ଉତ୍ତର ଶୁଣନ୍ତୁ"],"Stop reading":["पढ़ना बंद करें","ପଢ଼ିବା ବନ୍ଦ କରନ୍ତୁ"],"Clear":["साफ करें","ସଫା କରନ୍ତୁ"],"Finding guidance…":["मदद खोज रहे हैं…","ସହାୟତା ଖୋଜୁଛି…"],"Listening… tap Stop listening to finish.":["सुन रहे हैं… समाप्त करने के लिए सुनना बंद करें दबाएं।","ଶୁଣୁଛି… ସାରିବା ପାଇଁ ଶୁଣିବା ବନ୍ଦ କରନ୍ତୁ ଦବାନ୍ତୁ।"],"This device has no voice for the selected language. You can read the reply or change language.":["इस डिवाइस पर चुनी भाषा की आवाज़ उपलब्ध नहीं है। जवाब पढ़ें या भाषा बदलें।","ଏହି ଉପକରଣରେ ବଛା ଭାଷାର ସ୍ୱର ନାହିଁ। ଉତ୍ତର ପଢ଼ନ୍ତୁ ବା ଭାଷା ବଦଳାନ୍ତୁ।"],"How do weekly meal plans work?":["साप्ताहिक भोजन योजना कैसे काम करती है?","ସାପ୍ତାହିକ ଭୋଜନ ଯୋଜନା କିପରି କାମ କରେ?"],"Where are my product purchases?":["मेरे खरीदे उत्पाद कहाँ हैं?","ମୋ କିଣା ଉତ୍ପାଦ କେଉଁଠି ଅଛି?"],"How do I track an order?":["ऑर्डर कैसे ट्रैक करूँ?","ଅର୍ଡର୍ କିପରି ଦେଖିବି?"]});
Object.assign(uiTranslations, {"Paustik help":["Paustik सहायता","ପୌଷ୍ଟିକ ସହାୟତା"],"Our social channels are being set up.":["हमारे सोशल चैनल तैयार हो रहे हैं।","ଆମ ସୋସିଆଲ୍ ଚ୍ୟାନେଲ୍ ପ୍ରସ୍ତୁତ ହେଉଛି।"]});
Object.assign(uiTranslations,{"Get the app":["ऐप पाएं","ଆପ୍ ପାଆନ୍ତୁ"],"Explore meals":["भोजन देखें","ଭୋଜନ ଦେଖନ୍ତୁ"],"Android download · iPhone & web app":["Android डाउनलोड · iPhone और वेब ऐप","Android ଡାଉନଲୋଡ୍ · iPhone ଓ ୱେବ୍ ଆପ୍"],"Pause background":["वीडियो रोकें","ଭିଡିଓ ରୋକନ୍ତୁ"],"Play background":["वीडियो चलाएं","ଭିଡିଓ ଚଲାନ୍ତୁ"]});
Object.assign(uiTranslations,{"Our story":["हमारी कहानी","ଆମ କାହାଣୀ"]});
Object.assign(uiTranslations,{"Paustik Pay":["पौष्टिक पे","ପୌଷ୍ଟିକ ପେ"],"Food shop":["खाद्य दुकान","ଖାଦ୍ୟ ଦୋକାନ"],"Bulk meal bookings":["समूह के लिए भोजन","ଦଳ ପାଇଁ ଭୋଜନ"],"Bulk bookings":["बड़े ऑर्डर","ବଡ଼ ଅର୍ଡର୍"],"Quality & evidence":["गुणवत्ता और प्रमाण","ଗୁଣବତ୍ତା ଓ ପ୍ରମାଣ"]});
Object.assign(uiTranslations, {"Home":["होम","ହୋମ୍"]});
Object.assign(uiTranslations,{"Explore ScooFoo":["ScooFoo देखें","ScooFoo ଦେଖନ୍ତୁ"]});
Object.assign(uiTranslations,{"School tiffins":["स्कूल टिफिन","ସ୍କୁଲ୍ ଟିଫିନ୍"],"School reception":["स्कूल रिसेप्शन","ସ୍କୁଲ୍ ରିସେପସନ୍"],"Paustik meals":["पौष्टिक भोजन","ପୌଷ୍ଟିକ ଭୋଜନ"],"Open ScooFoo":["ScooFoo खोलें","ScooFoo ଖୋଲନ୍ତୁ"],"© 2026 Paustik. All rights reserved. ScooFoo is a service by Paustik.":["© 2026 Paustik. सर्वाधिकार सुरक्षित। ScooFoo, Paustik की एक सेवा है।","© ୨୦୨୬ ପୌଷ୍ଟିକ। ସମସ୍ତ ଅଧିକାର ସଂରକ୍ଷିତ। ScooFoo ପୌଷ୍ଟିକର ଏକ ସେବା।"],"Availability and delivery slots depend on service-area coverage. School tiffins require confirmed school reception.":["उपलब्धता और डिलीवरी स्लॉट सेवा क्षेत्र पर निर्भर हैं। स्कूल टिफिन के लिए स्कूल रिसेप्शन की पुष्टि ज़रूरी है।","ଉପଲବ୍ଧତା ଓ ଡେଲିଭରି ସମୟ ସେବା ଅଞ୍ଚଳ ଉପରେ ନିର୍ଭର କରେ। ସ୍କୁଲ୍ ଟିଫିନ୍ ପାଇଁ ସ୍କୁଲ୍ ରିସେପସନ୍‌ର ପୁଷ୍ଟି ଦରକାର।"]});
Object.assign(uiTranslations, schoolTranslations);
export function translated(text:string,language:UiLanguage){
 if(language==="en")return text;
 const normalized=text.trim().replace(/\s+/g," "),index=language==="hi"?0:1;
 const direct=uiTranslations[text]??lower[normalized.replaceAll("_"," ").toLowerCase()];
 if(direct)return direct[index];
 if(normalized.length<2000)for(const item of templateTranslations){
  const match=item.pattern.exec(normalized);if(!match)continue;
  const values=Object.fromEntries(item.names.map((name,i)=>[name,match[i+1]]));
  return item.value[index].replace(/\{(\w+)\}/g,(token,name:string)=>values[name]??token);
 }
 return text;
}

Object.assign(uiTranslations,{"Download app":["ऐप डाउनलोड करें","ଆପ୍ ଡାଉନଲୋଡ୍ କରନ୍ତୁ"]});

Object.assign(uiTranslations,{
 "Purchases & tracking":["खरीद और ट्रैकिंग","କିଣାକିଣି ଓ ଟ୍ରାକିଂ"],
 "Requests & orders":["अनुरोध और ऑर्डर","ଅନୁରୋଧ ଓ ଅର୍ଡର୍"],
 "Preferred delivery time (optional)":["पसंदीदा डिलीवरी समय (वैकल्पिक)","ପସନ୍ଦର ଡେଲିଭରି ସମୟ (ଇଚ୍ଛାଧୀନ)"],
 "Request product":["उत्पाद का अनुरोध करें","ଉତ୍ପାଦ ଅନୁରୋଧ କରନ୍ତୁ"],
 "Review & checkout":["समीक्षा और चेकआउट","ସମୀକ୍ଷା ଓ ଚେକଆଉଟ୍"],
 "Order one meal":["एक भोजन ऑर्डर करें","ଗୋଟିଏ ଭୋଜନ ଅର୍ଡର୍ କରନ୍ତୁ"],
 "Place order":["ऑर्डर करें","ଅର୍ଡର୍ କରନ୍ତୁ"],
 "No delivery partners online. Please try later.":["कोई डिलीवरी साथी ऑनलाइन नहीं है। बाद में प्रयास करें।","କୌଣସି ଡେଲିଭରି ସାଥୀ ଅନଲାଇନ୍ ନାହାନ୍ତି। ପରେ ଚେଷ୍ଟା କରନ୍ତୁ।"]
});

Object.assign(uiTranslations,{"Choose a meal plan, a one-time meal or homemade favourites.":["भोजन योजना, एक बार का भोजन या घर के बने पसंदीदा उत्पाद चुनें।","ଭୋଜନ ଯୋଜନା, ଗୋଟିଏ ଥରର ଭୋଜନ ବା ଘରୋଇ ପସନ୍ଦର ଉତ୍ପାଦ ବାଛନ୍ତୁ।"]});

Object.assign(uiTranslations,{
 "Respond before": [
  "इससे पहले जवाब दें",
  "ଏହା ପୂର୍ବରୁ ଉତ୍ତର ଦିଅନ୍ତୁ"
 ],
 ". No stock held yet.": [
  "। अभी स्टॉक आरक्षित नहीं है।",
  "। ଏଯାଏଁ ଷ୍ଟକ୍ ସଂରକ୍ଷିତ ହୋଇନାହିଁ।"
 ],
 "· Shelf life": [
  "· उपयोग अवधि",
  "· ବ୍ୟବହାର ଅବଧି"
 ],
 "hours after preparation.": [
  "बनने के बाद घंटे।",
  "ପ୍ରସ୍ତୁତି ପରେ ଘଣ୍ଟା।"
 ],
 "Ready batch expiry:": [
  "तैयार बैच की समाप्ति:",
  "ପ୍ରସ୍ତୁତ ବ୍ୟାଚ୍‌ର ଶେଷ ସମୟ:"
 ],
 "· requested delivery": [
  "· अनुरोधित डिलीवरी",
  "· ଅନୁରୋଧିତ ଡେଲିଭରି"
 ],
 "Homemade sattu, sweets, pickles and more, from Mother Kitchens near your saved delivery address.": [
  "आपके पते के पास की माँ रसोइयों से सत्तू, मिठाइयाँ और अचार।",
  "ଆପଣଙ୍କ ଠିକଣା ନିକଟର ମା’ଙ୍କ ରୋଷେଇଘରୁ ସତ୍ତୁ, ମିଠା ଓ ଆଚାର।"
 ],
 "India time · delivery ends 9 p.m. · new pickups close 8:30 p.m.": [
  "भारतीय समय · डिलीवरी रात 9 बजे तक · नया पिकअप 8:30 बजे तक",
  "ଭାରତୀୟ ସମୟ · ଡେଲିଭରି ରାତି ୯ଟା ପର୍ଯ୍ୟନ୍ତ · ନୂଆ ପିକଅପ୍ ୮:୩୦ ପର୍ଯ୍ୟନ୍ତ"
 ],
 "The mother confirms readiness or proposes a time. You can agree or counter-propose. Confirm checkout after agreement; requests hold no stock and take no payment. Ready products must arrive before batch expiry. Review ingredients, allergens, storage and shelf life.": [
  "माँ तैयारी और समय की पुष्टि करेंगी। आप समय स्वीकार या बदल सकते हैं। सहमति के बाद चेकआउट करें। अनुरोध पर स्टॉक आरक्षित या भुगतान नहीं होता। बैच समाप्त होने से पहले डिलीवरी होनी चाहिए। सामग्री, एलर्जी और भंडारण जाँचें।",
  "ମା’ ପ୍ରସ୍ତୁତି ଓ ସମୟ ନିଶ୍ଚିତ କରିବେ। ଆପଣ ସମୟ ମାନିପାରିବେ ବା ବଦଳାଇପାରିବେ। ସହମତି ପରେ ଚେକଆଉଟ୍ କରନ୍ତୁ। ଅନୁରୋଧରେ ଷ୍ଟକ୍ ସଂରକ୍ଷଣ ବା ଦେୟ ହୁଏନାହିଁ। ବ୍ୟାଚ୍ ଅବଧି ପୂର୍ବରୁ ଡେଲିଭରି ଦରକାର। ସାମଗ୍ରୀ, ଆଲର୍ଜି ଓ ସଂରକ୍ଷଣ ଯାଞ୍ଚ କରନ୍ତୁ।"
 ],
 "Loading marketplace…": [
  "दुकान लोड हो रही है…",
  "ଦୋକାନ ଲୋଡ୍ ହେଉଛି…"
 ],
 "Vegan": [
  "पूर्णतः वनस्पति आधारित",
  "ସମ୍ପୂର୍ଣ୍ଣ ଉଦ୍ଭିଦ ଆଧାରିତ"
 ],
 "A further 30-minute travel buffer applies.": [
  "यात्रा के लिए अतिरिक्त 30 मिनट रखें।",
  "ଯାତ୍ରା ପାଇଁ ଅତିରିକ୍ତ ୩୦ ମିନିଟ୍ ରଖନ୍ତୁ।"
 ],
 "Ready batch expires · IST": [
  "तैयार बैच का अंतिम समय · भारतीय समय",
  "ପ୍ରସ୍ତୁତ ବ୍ୟାଚ୍‌ର ଶେଷ ସମୟ · ଭାରତୀୟ ସମୟ"
 ],
 "Shelf life after preparation · hours": [
  "बनने के बाद उपयोग अवधि · घंटे",
  "ପ୍ରସ୍ତୁତି ପରେ ବ୍ୟବହାର ଅବଧି · ଘଣ୍ଟା"
 ],
 "List while this kitchen is approved and accepting orders": [
  "स्वीकृत रसोई के ऑर्डर लेते समय उत्पाद दिखाएँ",
  "ଅନୁମୋଦିତ ରୋଷେଇଘର ଅର୍ଡର୍ ନେଉଥିବା ବେଳେ ଉତ୍ପାଦ ଦେଖାନ୍ତୁ"
 ],
 "Set a delivery address and pin to see products that can reach you.": [
  "उपलब्ध उत्पाद देखने के लिए डिलीवरी पता और पिन सहेजें।",
  "ଉପଲବ୍ଧ ଉତ୍ପାଦ ଦେଖିବା ପାଇଁ ଡେଲିଭରି ଠିକଣା ଓ ପିନ୍ ସଞ୍ଚୟ କରନ୍ତୁ।"
 ],
 "Set delivery location →": [
  "डिलीवरी स्थान चुनें →",
  "ଡେଲିଭରି ଅବସ୍ଥାନ ବାଛନ୍ତୁ →"
 ],
 "Latest 100 products and 60 delivery-time requests. Completed purchases also appear in Orders and Partner earnings.": [
  "नवीनतम 100 उत्पाद और 60 समय अनुरोध। पूरी खरीद ऑर्डर और साझेदार आय में भी दिखती है।",
  "ନୂଆ ୧୦୦ ଉତ୍ପାଦ ଓ ୬୦ ସମୟ ଅନୁରୋଧ। ସମ୍ପୂର୍ଣ୍ଣ କିଣାକିଣି ଅର୍ଡର୍ ଓ ସାଥୀଙ୍କ ଆୟରେ ମଧ୍ୟ ଦେଖାଯାଏ।"
 ],
 "Draft / not listed. Confirm product details, enable listing and set stock. No separate product approval is required; your kitchen must be approved and open.": [
  "ड्राफ्ट: विवरण और स्टॉक की पुष्टि करके सूची चालू करें। अलग उत्पाद स्वीकृति नहीं चाहिए; रसोई स्वीकृत और खुली होनी चाहिए।",
  "ଡ୍ରାଫ୍ଟ: ବିବରଣୀ ଓ ଷ୍ଟକ୍ ନିଶ୍ଚିତ କରି ତାଲିକା ସକ୍ରିୟ କରନ୍ତୁ। ଅଲଗା ଉତ୍ପାଦ ଅନୁମୋଦନ ଦରକାର ନାହିଁ; ରୋଷେଇଘର ଅନୁମୋଦିତ ଓ ଖୋଲା ଥିବା ଦରକାର।"
 ],
 "units · minimum": [
  "पैक · न्यूनतम",
  "ପ୍ୟାକ୍ · ସର୍ବନିମ୍ନ"
 ],
 "· preparation": [
  "· तैयारी",
  "· ପ୍ରସ୍ତୁତି"
 ],
 "min + travel": [
  "मिनट + यात्रा",
  "ମିନିଟ୍ + ଯାତ୍ରା"
 ],
 "Ingredients, allergens & storage": [
  "सामग्री, एलर्जी और भंडारण",
  "ସାମଗ୍ରୀ, ଆଲର୍ଜି ଓ ସଂରକ୍ଷଣ"
 ],
 "Prepared batch expiry:": [
  "तैयार बैच की समाप्ति:",
  "ପ୍ରସ୍ତୁତ ବ୍ୟାଚ୍‌ର ଶେଷ ସମୟ:"
 ],
 "This product is outside the 25 km delivery area around its kitchen.": [
  "यह उत्पाद रसोई के 25 किमी डिलीवरी क्षेत्र से बाहर है।",
  "ଏହି ଉତ୍ପାଦ ରୋଷେଇଘରର ୨୫ କିମି ଡେଲିଭରି ଅଞ୍ଚଳ ବାହାରେ ଅଛି।"
 ],
 "Check your saved pin →": [
  "सहेजा पिन जाँचें →",
  "ସଞ୍ଚିତ ପିନ୍ ଯାଞ୍ଚ କରନ୍ତୁ →"
 ],
 "No products to show yet.": [
  "अभी कोई उत्पाद उपलब्ध नहीं है।",
  "ଏବେ କୌଣସି ଉତ୍ପାଦ ଉପଲବ୍ଧ ନାହିଁ।"
 ],
 "Made for your everyday": [
  "आपके हर दिन के लिए",
  "ଆପଣଙ୍କ ପ୍ରତିଦିନ ପାଇଁ"
 ],
 "A little planning. A lot of home.": [
  "थोड़ी योजना। घर जैसा सुकून।",
  "ଟିକିଏ ଯୋଜନା। ଘରର ଆପଣାପଣ।"
 ],
 "Choose how to order": [
  "ऑर्डर करने का तरीका चुनें",
  "ଅର୍ଡର୍ କରିବାର ଉପାୟ ବାଛନ୍ତୁ"
 ],
 "Pack at home. Follow pickup and school reception handover.": [
  "घर पर पैक करें। पिकअप और स्कूल रिसेप्शन तक की जानकारी पाएँ।",
  "ଘରେ ପ୍ୟାକ୍ କରନ୍ତୁ। ପିକଅପ୍ ଓ ସ୍କୁଲ୍ ରିସେପସନ୍ ହସ୍ତାନ୍ତର ଦେଖନ୍ତୁ।"
 ],
 "Ordered": [
  "ऑर्डर किया",
  "ଅର୍ଡର୍ ହୋଇଛି"
 ],
 "· For": [
  "· डिलीवरी",
  "· ଡେଲିଭରି"
 ],
 "Orders could not load.": [
  "ऑर्डर लोड नहीं हो सके।",
  "ଅର୍ଡର୍ ଲୋଡ୍ ହୋଇପାରିଲା ନାହିଁ।"
 ],
 "← Newer orders": [
  "← नए ऑर्डर",
  "← ନୂଆ ଅର୍ଡର୍"
 ],
 "Page": [
  "पृष्ठ",
  "ପୃଷ୍ଠା"
 ],
 "Older orders →": [
  "पुराने ऑर्डर →",
  "ପୁରୁଣା ଅର୍ଡର୍ →"
 ],
 "Meal plans": [
  "भोजन योजनाएँ",
  "ଭୋଜନ ଯୋଜନା"
 ],
 "We couldn’t load your meal plans right now. Refresh this page in a moment.": [
  "भोजन योजनाएँ लोड नहीं हुईं। थोड़ी देर में पृष्ठ रीफ्रेश करें।",
  "ଭୋଜନ ଯୋଜନା ଲୋଡ୍ ହୋଇନାହିଁ। ଟିକିଏ ପରେ ପୃଷ୍ଠା ପୁଣି ଖୋଲନ୍ତୁ।"
 ],
 "Started": [
  "शुरुआत",
  "ଆରମ୍ଭ"
 ],
 "No meal plan yet": [
  "अभी कोई भोजन योजना नहीं",
  "ଏଯାଏଁ ଭୋଜନ ଯୋଜନା ନାହିଁ"
 ],
 "When you choose a plan through the live marketplace, its status and renewal details will appear here.": [
  "योजना चुनने के बाद उसकी स्थिति और नवीनीकरण यहाँ दिखेंगे।",
  "ଯୋଜନା ବାଛିବା ପରେ ସ୍ଥିତି ଓ ନବୀକରଣ ବିବରଣୀ ଏଠାରେ ଦେଖାଯିବ।"
 ],
 "Find a kitchen": [
  "रसोई खोजें",
  "ରୋଷେଇଘର ଖୋଜନ୍ତୁ"
 ],
 "Plans stay flexible": [
  "आपकी सुविधानुसार योजना",
  "ଆପଣଙ୍କ ସୁବିଧା ଅନୁସାରେ ଯୋଜନା"
 ],
 "Cancel at least four hours before delivery. Eligible paid value, less the ₹5 processing fee, goes to your Paustik wallet.": [
  "डिलीवरी से कम से कम चार घंटे पहले रद्द करें। पात्र भुगतान से ₹5 शुल्क काटकर Paustik वॉलेट में लौटेगा।",
  "ଡେଲିଭରିର ଅତିକମରେ ଚାରି ଘଣ୍ଟା ପୂର୍ବରୁ ବାତିଲ୍ କରନ୍ତୁ। ଯୋଗ୍ୟ ଦେୟରୁ ₹୫ ଶୁଳ୍କ କଟି Paustik ୱାଲେଟ୍‌କୁ ଫେରିବ।"
 ],
 "Updates retry every 15 seconds while this panel is open.": [
  "पैनल खुला रहने पर हर 15 सेकंड में अपडेट होगा।",
  "ଏହି ପ୍ୟାନେଲ୍ ଖୋଲା ଥିବା ବେଳେ ପ୍ରତି ୧୫ ସେକେଣ୍ଡରେ ଅପଡେଟ୍ ହେବ।"
 ],
 "Loading your order timeline…": [
  "ऑर्डर की गतिविधियाँ लोड हो रही हैं…",
  "ଅର୍ଡର୍‌ର କାର୍ଯ୍ୟକଳାପ ଲୋଡ୍ ହେଉଛି…"
 ],
 "Handover verified ·": [
  "हस्तांतरण सत्यापित ·",
  "ହସ୍ତାନ୍ତର ଯାଞ୍ଚ ହୋଇଛି ·"
 ],
 "GPS accuracy ±": [
  "जीपीएस सटीकता ±",
  "ଜିପିଏସ୍ ସଠିକତା ±"
 ],
 "m · Updated": [
  "मी · अपडेट",
  "ମି · ଅପଡେଟ୍"
 ],
 "This is a GPS update, not a road route or traffic-based arrival estimate.": [
  "यह जीपीएस स्थान है; सड़क मार्ग या ट्रैफिक के अनुसार अनुमान नहीं।",
  "ଏହା ଜିପିଏସ୍ ଅବସ୍ଥାନ; ସଡ଼କ ମାର୍ଗ ବା ଟ୍ରାଫିକ୍ ଆଧାରିତ ପହଞ୍ଚିବା ଅନୁମାନ ନୁହେଁ।"
 ],
 "Refreshes every 15 seconds while open.": [
  "खुले रहने पर हर 15 सेकंड में अपडेट।",
  "ଖୋଲା ଥିବା ବେଳେ ପ୍ରତି ୧୫ ସେକେଣ୍ଡରେ ଅପଡେଟ୍।"
 ],
 "Veg & non-veg": [
  "शाकाहारी और मांसाहारी",
  "ନିରାମିଷ ଓ ଆମିଷ"
 ],
 "Non-veg": [
  "मांसाहारी",
  "ଆମିଷ"
 ],
 "From": [
  "से शुरू",
  "ଠାରୁ ଆରମ୍ଭ"
 ],
 "View menu →": [
  "मेन्यू देखें →",
  "ମେନୁ ଦେଖନ୍ତୁ →"
 ],
 "Outside 25 km delivery area · browse only": [
  "25 किमी क्षेत्र से बाहर · केवल देखें",
  "୨୫ କିମି ଅଞ୍ଚଳ ବାହାରେ · କେବଳ ଦେଖନ୍ତୁ"
 ],
 "Sample · no booking": [
  "नमूना · बुकिंग नहीं",
  "ନମୁନା · ବୁକିଂ ନାହିଁ"
 ],
 "Cooked for your day": [
  "आपके दिन के लिए बना",
  "ଆପଣଙ୍କ ଦିନ ପାଇଁ ପ୍ରସ୍ତୁତ"
 ],
 "Choose breakfast, lunch or light dinner. Order once or reserve 3–7 days. Dinner delivery ends by 9 p.m. IST.": [
  "नाश्ता, दोपहर या हल्का रात का भोजन चुनें। एक बार या 3–7 दिन बुक करें। रात की डिलीवरी 9 बजे तक।",
  "ଜଳଖିଆ, ମଧ୍ୟାହ୍ନ ବା ହାଲୁକା ରାତ୍ରି ଭୋଜନ ବାଛନ୍ତୁ। ଗୋଟିଏ ଥର ବା ୩–୭ ଦିନ ବୁକ୍ କରନ୍ତୁ। ରାତ୍ରି ଡେଲିଭରି ୯ଟା ପର୍ଯ୍ୟନ୍ତ।"
 ],
 "All periods": [
  "सभी समय",
  "ସମସ୍ତ ସମୟ"
 ],
 "meal": [
  "भोजन",
  "ଭୋଜନ"
 ],
 "for": [
  "के लिए",
  "ପାଇଁ"
 ],
 "One-time special": [
  "एक बार का विशेष भोजन",
  "ଗୋଟିଏ ଥରର ବିଶେଷ ଭୋଜନ"
 ],
 "· Delivery at": [
  "· डिलीवरी समय",
  "· ଡେଲିଭରି ସମୟ"
 ],
 "IST ·": [
  "भारतीय समय ·",
  "ଭାରତୀୟ ସମୟ ·"
 ],
 "Check delivery address to order →": [
  "ऑर्डर के लिए पता जाँचें →",
  "ଅର୍ଡର୍ ପାଇଁ ଠିକଣା ଯାଞ୍ଚ କରନ୍ତୁ →"
 ],
 "No meals match that preference on this day": [
  "इस दिन आपकी पसंद का भोजन नहीं है",
  "ଏହି ଦିନ ଆପଣଙ୍କ ପସନ୍ଦର ଭୋଜନ ନାହିଁ"
 ],
 "Choose another day or select “All meals”.": [
  "दूसरा दिन या “सभी भोजन” चुनें।",
  "ଅନ୍ୟ ଦିନ ବା “ସମସ୍ତ ଭୋଜନ” ବାଛନ୍ତୁ।"
 ],
 "Delivery location ready": [
  "डिलीवरी स्थान सहेजा गया",
  "ଡେଲିଭରି ଅବସ୍ଥାନ ସଞ୍ଚିତ"
 ],
 "Set your delivery pin": [
  "डिलीवरी पिन चुनें",
  "ଡେଲିଭରି ପିନ୍ ବାଛନ୍ତୁ"
 ],
 "Waiting for GPS…": [
  "जीपीएस की प्रतीक्षा…",
  "ଜିପିଏସ୍‌କୁ ଅପେକ୍ଷା…"
 ],
 "Update location": [
  "स्थान बदलें",
  "ଅବସ୍ଥାନ ବଦଳାନ୍ତୁ"
 ],
 "Use my location": [
  "मेरा स्थान लें",
  "ମୋ ଅବସ୍ଥାନ ନିଅନ୍ତୁ"
 ],
 "♥ Mother saved": [
  "♥ माँ की रसोई सहेजी गई",
  "♥ ମା’ଙ୍କ ରୋଷେଇଘର ସଞ୍ଚିତ"
 ],
 "♡ Save this mother": [
  "♡ इस माँ की रसोई सहेजें",
  "♡ ଏହି ମା’ଙ୍କ ରୋଷେଇଘର ସଞ୍ଚୟ କରନ୍ତୁ"
 ],
 "Cancel by": [
  "इससे पहले रद्द करें",
  "ଏହା ପୂର୍ବରୁ ବାତିଲ୍ କରନ୍ତୁ"
 ],
 "Cancelling…": [
  "रद्द हो रहा है…",
  "ବାତିଲ୍ ହେଉଛି…"
 ],
 "Cancel this day": [
  "इस दिन का भोजन रद्द करें",
  "ଏହି ଦିନର ଭୋଜନ ବାତିଲ୍ କରନ୍ତୁ"
 ],
 "Coupon or voucher": [
  "कूपन या वाउचर",
  "କୁପନ୍ ବା ଭାଉଚର୍"
 ],
 "Apply": [
  "लागू करें",
  "ଲାଗୁ କରନ୍ତୁ"
 ],
 "Retry": [
  "फिर कोशिश करें",
  "ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ"
 ],
 "Calculating your delivery and total…": [
  "डिलीवरी और कुल राशि की गणना…",
  "ଡେଲିଭରି ଓ ମୋଟ ଦେୟ ହିସାବ ହେଉଛି…"
 ],
 "Food subtotal": [
  "भोजन का उप-योग",
  "ଭୋଜନର ଉପମୋଟ"
 ],
 "Coupon": [
  "कूपन",
  "କୁପନ୍"
 ],
 "Order total": [
  "ऑर्डर का कुल",
  "ଅର୍ଡର୍‌ର ମୋଟ"
 ],
 "Wallet credit": [
  "वॉलेट राशि",
  "ୱାଲେଟ୍ ରାଶି"
 ],
 "Remaining payable": [
  "बाकी देय",
  "ବାକି ଦେୟ"
 ],
 "Quote valid for 15 minutes. Delivery uses the distance between saved pins. Wallet credit is checked again when you confirm.": [
  "कुल राशि 15 मिनट मान्य है। डिलीवरी सहेजे पिनों की दूरी पर आधारित है। पुष्टि पर वॉलेट फिर जाँचा जाएगा।",
  "ମୋଟ ରାଶି ୧୫ ମିନିଟ୍ ପାଇଁ ବୈଧ। ଡେଲିଭରି ସଞ୍ଚିତ ପିନ୍‌ର ଦୂରତା ଉପରେ ଆଧାରିତ। ପୁଷ୍ଟି ବେଳେ ୱାଲେଟ୍ ପୁଣି ଯାଞ୍ଚ ହେବ।"
 ],
 "Upload photo": [
  "फोटो अपलोड करें",
  "ଫଟୋ ଅପଲୋଡ୍ କରନ୍ତୁ"
 ],
 "Remove photo": [
  "फोटो हटाएँ",
  "ଫଟୋ ହଟାନ୍ତୁ"
 ],
 "PNG, JPG or WebP · up to 5 MB. Shown in your own account.": [
  "PNG, JPG या WebP · अधिकतम 5 MB · आपके खाते में दिखेगी।",
  "PNG, JPG ବା WebP · ସର୍ବାଧିକ ୫ MB · ଆପଣଙ୍କ ଖାତାରେ ଦେଖାଯିବ।"
 ],
 "Loading your profile…": [
  "प्रोफ़ाइल लोड हो रही है…",
  "ପ୍ରୋଫାଇଲ୍ ଲୋଡ୍ ହେଉଛି…"
 ],
 "Your updates": [
  "आपकी सूचनाएँ",
  "ଆପଣଙ୍କ ସୂଚନା"
 ],
 "Device push is on": [
  "इस डिवाइस पर सूचनाएँ चालू हैं",
  "ଏହି ଡିଭାଇସ୍‌ରେ ସୂଚନା ସକ୍ରିୟ"
 ],
 "Stay updated": [
  "सूचनाएँ पाएँ",
  "ସୂଚନା ପାଆନ୍ତୁ"
 ],
 "Order, kitchen, payment and delivery updates. Lock-screen messages hide account details.": [
  "ऑर्डर, रसोई, भुगतान और डिलीवरी की सूचनाएँ। लॉक स्क्रीन पर खाते की जानकारी नहीं दिखेगी।",
  "ଅର୍ଡର୍, ରୋଷେଇଘର, ଦେୟ ଓ ଡେଲିଭରି ସୂଚନା। ଲକ୍ ସ୍କ୍ରିନ୍‌ରେ ଖାତା ବିବରଣୀ ଲୁଚି ରହିବ।"
 ],
 "Updating…": [
  "अपडेट हो रहा है…",
  "ଅପଡେଟ୍ ହେଉଛି…"
 ],
 "Turn off device push": [
  "डिवाइस सूचनाएँ बंद करें",
  "ଡିଭାଇସ୍ ସୂଚନା ବନ୍ଦ କରନ୍ତୁ"
 ],
 "Enable device push": [
  "डिवाइस सूचनाएँ चालू करें",
  "ଡିଭାଇସ୍ ସୂଚନା ସକ୍ରିୟ କରନ୍ତୁ"
 ],
 "Send test notification": [
  "जाँच सूचना भेजें",
  "ଯାଞ୍ଚ ସୂଚନା ପଠାନ୍ତୁ"
 ],
 "Push activation is pending. In-app updates are available now.": [
  "पुश सक्रिय होना बाकी है। ऐप में सूचनाएँ उपलब्ध हैं।",
  "ପୁଶ୍ ସକ୍ରିୟ ହେବା ବାକି ଅଛି। ଆପ୍‌ରେ ସୂଚନା ଉପଲବ୍ଧ।"
 ],
 "Use a browser with Web Push support. On iPhone/iPad, open the installed Home Screen app.": [
  "पुश समर्थित ब्राउज़र लें। iPhone/iPad पर होम स्क्रीन में इंस्टॉल ऐप खोलें।",
  "ପୁଶ୍ ସମର୍ଥିତ ବ୍ରାଉଜର୍ ବ୍ୟବହାର କରନ୍ତୁ। iPhone/iPad ରେ ହୋମ୍ ସ୍କ୍ରିନ୍‌ରେ ଇନଷ୍ଟଲ୍ ଆପ୍ ଖୋଲନ୍ତୁ।"
 ],
 "Mark all as read": [
  "सभी पढ़ा हुआ चिह्नित करें",
  "ସବୁ ପଢ଼ାହୋଇଛି ଚିହ୍ନିତ କରନ୍ତୁ"
 ],
 "Open ScooFoo →": [
  "ScooFoo खोलें →",
  "ScooFoo ଖୋଲନ୍ତୁ →"
 ],
 "Mark as read": [
  "पढ़ा हुआ चिह्नित करें",
  "ପଢ଼ାହୋଇଛି ଚିହ୍ନିତ କରନ୍ତୁ"
 ],
 "Loading your updates…": [
  "सूचनाएँ लोड हो रही हैं…",
  "ସୂଚନା ଲୋଡ୍ ହେଉଛି…"
 ],
 "Your account updates will appear here.": [
  "आपके खाते की सूचनाएँ यहाँ आएँगी।",
  "ଆପଣଙ୍କ ଖାତାର ସୂଚନା ଏଠାରେ ଦେଖାଯିବ।"
 ],
 "Open notification inbox →": [
  "सूचना इनबॉक्स खोलें →",
  "ସୂଚନା ଇନବକ୍ସ ଖୋଲନ୍ତୁ →"
 ],
 "Subscription meal period": [
  "सदस्यता के भोजन का समय",
  "ସବସ୍କ୍ରିପସନ୍ ଭୋଜନ ସମୟ"
 ],
 "Each plan covers one period. Reserve a separate plan for another period.": [
  "हर योजना एक भोजन समय के लिए है। दूसरे समय के लिए अलग योजना बुक करें।",
  "ପ୍ରତି ଯୋଜନା ଗୋଟିଏ ଭୋଜନ ସମୟ ପାଇଁ। ଅନ୍ୟ ସମୟ ପାଇଁ ଅଲଗା ଯୋଜନା ବୁକ୍ କରନ୍ତୁ।"
 ],
 "Select one meal per day. You can change each choice before reserving.": [
  "प्रतिदिन एक भोजन चुनें। बुकिंग से पहले बदल सकते हैं।",
  "ପ୍ରତିଦିନ ଗୋଟିଏ ଭୋଜନ ବାଛନ୍ତୁ। ବୁକିଂ ପୂର୍ବରୁ ବଦଳାଇପାରିବେ।"
 ],
 "selected": [
  "चुने गए",
  "ବଛାଯାଇଛି"
 ],
 "including delivery": [
  "डिलीवरी सहित",
  "ଡେଲିଭରି ସହିତ"
 ],
 "food subtotal": [
  "भोजन का उप-योग",
  "ଭୋଜନର ଉପମୋଟ"
 ],
 "Review plan ↓": [
  "योजना देखें ↓",
  "ଯୋଜନା ଦେଖନ୍ତୁ ↓"
 ],
 "Select first available days:": [
  "पहले उपलब्ध दिन चुनें:",
  "ପ୍ରଥମ ଉପଲବ୍ଧ ଦିନ ବାଛନ୍ତୁ:"
 ],
 "This kitchen currently has": [
  "इस रसोई में अभी",
  "ଏହି ରୋଷେଇଘରେ ଏବେ"
 ],
 "available": [
  "उपलब्ध",
  "ଉପଲବ୍ଧ"
 ],
 "serving": [
  "परोस",
  "ପରିବେଷଣ"
 ],
 "servings": [
  "परोस",
  "ପରିବେଷଣ"
 ],
 ". A subscription needs at least three days. Try fewer servings or order an available meal for one day.": [
  "। सदस्यता के लिए कम से कम तीन दिन चाहिए। परोस कम करें या एक दिन का भोजन चुनें।",
  "। ସବସ୍କ୍ରିପସନ୍ ପାଇଁ ଅତିକମରେ ତିନି ଦିନ ଦରକାର। ପରିବେଷଣ କମାନ୍ତୁ ବା ଗୋଟିଏ ଦିନର ଭୋଜନ ବାଛନ୍ତୁ।"
 ],
 "/ serving": [
  "/ परोस",
  "/ ପରିବେଷଣ"
 ],
 "Your weekly table": [
  "आपकी साप्ताहिक योजना",
  "ଆପଣଙ୍କ ସାପ୍ତାହିକ ଯୋଜନା"
 ],
 "of 7 days selected": [
  "/ 7 दिन चुने गए",
  "/ ୭ ଦିନ ବଛାଯାଇଛି"
 ],
 "Your chosen meals and total will appear here.": [
  "चुने हुए भोजन और कुल राशि यहाँ दिखेंगे।",
  "ବଛାଯାଇଥିବା ଭୋଜନ ଓ ମୋଟ ରାଶି ଏଠାରେ ଦେଖାଯିବ।"
 ],
 "Meals ·": [
  "भोजन ·",
  "ଭୋଜନ ·"
 ],
 "Delivery ·": [
  "डिलीवरी ·",
  "ଡେଲିଭରି ·"
 ],
 "Select three different days to see the delivery quote and apply a coupon.": [
  "डिलीवरी शुल्क और कूपन के लिए तीन अलग दिन चुनें।",
  "ଡେଲିଭରି ଶୁଳ୍କ ଓ କୁପନ୍ ପାଇଁ ତିନିଟି ଅଲଗା ଦିନ ବାଛନ୍ତୁ।"
 ],
 "Preview total only. No booking or payment is created.": [
  "केवल कुल राशि का नमूना। बुकिंग या भुगतान नहीं होगा।",
  "କେବଳ ମୋଟ ରାଶିର ନମୁନା। ବୁକିଂ ବା ଦେୟ ହେବ ନାହିଁ।"
 ],
 "Wallet credit is applied when you reserve. Any remaining balance is due outside the app; no online payment is taken.": [
  "बुकिंग पर वॉलेट राशि लगेगी। बाकी राशि ऐप से बाहर देय है; ऑनलाइन भुगतान नहीं लिया जाएगा।",
  "ବୁକିଂ ବେଳେ ୱାଲେଟ୍ ରାଶି ଲାଗିବ। ବାକି ରାଶି ଆପ୍ ବାହାରେ ଦେୟ; ଅନଲାଇନ୍ ଦେୟ ନିଆଯିବ ନାହିଁ।"
 ],
 "Set your delivery pin above to confirm delivery before reserving.": [
  "बुकिंग से पहले डिलीवरी पिन सहेजें।",
  "ବୁକିଂ ପୂର୍ବରୁ ଡେଲିଭରି ପିନ୍ ସଞ୍ଚୟ କରନ୍ତୁ।"
 ],
 "One week only. No automatic renewal. Cancel a day 5+ hours before delivery; eligible paid value less ₹5 returns to your wallet.": [
  "केवल एक सप्ताह। अपने आप नवीनीकरण नहीं। डिलीवरी से 5+ घंटे पहले रद्द करने पर पात्र राशि से ₹5 काटकर वॉलेट में लौटेगी।",
  "କେବଳ ଗୋଟିଏ ସପ୍ତାହ। ସ୍ୱୟଂଚାଳିତ ନବୀକରଣ ନାହିଁ। ୫+ ଘଣ୍ଟା ପୂର୍ବରୁ ବାତିଲ୍ କଲେ ଯୋଗ୍ୟ ରାଶିରୁ ₹୫ କଟି ୱାଲେଟ୍‌କୁ ଫେରିବ।"
 ],
 "View my orders and plans →": [
  "मेरे ऑर्डर और योजनाएँ →",
  "ମୋ ଅର୍ଡର୍ ଓ ଯୋଜନା →"
 ],
 "Add test credit · ₹": [
  "परीक्षण राशि जोड़ें · ₹",
  "ପରୀକ୍ଷା ରାଶି ଯୋଡ଼ନ୍ତୁ · ₹"
 ],
 "Your credit and reservation activity will appear here.": [
  "आपकी राशि और बुकिंग की गतिविधियाँ यहाँ दिखेंगी।",
  "ଆପଣଙ୍କ ରାଶି ଓ ବୁକିଂ କାର୍ଯ୍ୟକଳାପ ଏଠାରେ ଦେଖାଯିବ।"
 ],
 "← All kitchens": [
  "← सभी रसोइयाँ",
  "← ସମସ୍ତ ରୋଷେଇଘର"
 ],
 "This kitchen’s menu isn’t available": [
  "इस रसोई का मेन्यू उपलब्ध नहीं है",
  "ଏହି ରୋଷେଇଘରର ମେନୁ ଉପଲବ୍ଧ ନାହିଁ"
 ],
 "We couldn’t load this menu": [
  "मेन्यू लोड नहीं हो सका",
  "ମେନୁ ଲୋଡ୍ ହୋଇପାରିଲା ନାହିଁ"
 ],
 "It may have sold out, paused orders or be outside your delivery area. Choose another kitchen to see available meals.": [
  "स्टॉक समाप्त, ऑर्डर बंद या क्षेत्र से बाहर हो सकता है। दूसरी रसोई चुनें।",
  "ଷ୍ଟକ୍ ଶେଷ, ଅର୍ଡର୍ ବନ୍ଦ ବା ଅଞ୍ଚଳ ବାହାରେ ଥାଇପାରେ। ଅନ୍ୟ ରୋଷେଇଘର ବାଛନ୍ତୁ।"
 ],
 "Please try again in a moment.": [
  "थोड़ी देर में फिर प्रयास करें।",
  "ଟିକିଏ ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।"
 ],
 "Explore kitchens": [
  "रसोइयाँ देखें",
  "ରୋଷେଇଘର ଦେଖନ୍ତୁ"
 ],
 "Choose a kitchen": [
  "रसोई चुनें",
  "ରୋଷେଇଘର ବାଛନ୍ତୁ"
 ],
 "Explore its menu": [
  "मेन्यू देखें",
  "ମେନୁ ଦେଖନ୍ତୁ"
 ],
 "Build your subscription": [
  "सदस्यता बनाएँ",
  "ସବସ୍କ୍ରିପସନ୍ ବନାନ୍ତୁ"
 ],
 "Sample kitchen preview": [
  "नमूना रसोई",
  "ନମୁନା ରୋଷେଇଘର"
 ],
 "This menu, rating and availability are for demonstration. You can explore a subscription price, but no order or payment will be created.": [
  "मेन्यू, रेटिंग और उपलब्धता नमूने हैं। कीमत देख सकते हैं; ऑर्डर या भुगतान नहीं होगा।",
  "ମେନୁ, ରେଟିଂ ଓ ଉପଲବ୍ଧତା ନମୁନା। ଦାମ ଦେଖିପାରିବେ; ଅର୍ଡର୍ ବା ଦେୟ ହେବ ନାହିଁ।"
 ],
 "Meet a sample mother": [
  "नमूना माँ रसोई",
  "ନମୁନା ମା’ଙ୍କ ରୋଷେଇଘର"
 ],
 "From a mother-led kitchen": [
  "माँ की रसोई से",
  "ମା’ଙ୍କ ରୋଷେଇଘରୁ"
 ],
 "Prepared by": [
  "बनाने वाली",
  "ପ୍ରସ୍ତୁତ କରିଛନ୍ତି"
 ],
 "/ meal": [
  "/ भोजन",
  "/ ଭୋଜନ"
 ],
 "menu days": [
  "मेन्यू के दिन",
  "ମେନୁ ଦିନ"
 ],
 "km away": [
  "किमी दूर",
  "କିମି ଦୂରରେ"
 ],
 "Meal subscription →": [
  "भोजन सदस्यता →",
  "ଭୋଜନ ସବସ୍କ୍ରିପସନ୍ →"
 ],
 "Neighbourhood delivery": [
  "पड़ोस में डिलीवरी",
  "ପଡ଼ୋଶରେ ଡେଲିଭରି"
 ],
 "Clear daily pricing": [
  "स्पष्ट दैनिक कीमत",
  "ସ୍ପଷ୍ଟ ଦୈନିକ ମୂଲ୍ୟ"
 ],
 "Meal price + distance-based delivery, shown before booking": [
  "भोजन + दूरी आधारित डिलीवरी; बुकिंग से पहले कुल दिखेगा",
  "ଭୋଜନ + ଦୂରତା ଆଧାରିତ ଡେଲିଭରି; ବୁକିଂ ପୂର୍ବରୁ ମୋଟ ଦେଖାଯିବ"
 ],
 "Make it your everyday kitchen": [
  "अपनी रोज़ की रसोई चुनें",
  "ଆପଣଙ୍କ ପ୍ରତିଦିନର ରୋଷେଇଘର ବାଛନ୍ତୁ"
 ],
 "Choose 3–7 days from this mother’s available menu. Your meals, your days, one kitchen.": [
  "इस माँ के मेन्यू से 3–7 दिन चुनें। आपका भोजन, आपके दिन, एक रसोई।",
  "ଏହି ମା’ଙ୍କ ମେନୁରୁ ୩–୭ ଦିନ ବାଛନ୍ତୁ। ଆପଣଙ୍କ ଭୋଜନ, ଆପଣଙ୍କ ଦିନ, ଗୋଟିଏ ରୋଷେଇଘର।"
 ],
 "3 days minimum": [
  "कम से कम 3 दिन",
  "ଅତିକମରେ ୩ ଦିନ"
 ],
 "Good to know before you reserve": [
  "बुकिंग से पहले जानें",
  "ବୁକିଂ ପୂର୍ବରୁ ଜାଣନ୍ତୁ"
 ],
 "A flexible week": [
  "सुविधानुसार सप्ताह",
  "ସୁବିଧା ଅନୁସାରେ ସପ୍ତାହ"
 ],
 "Subscriptions cover your selected 3–7 days in one week. Renew manually when you are ready.": [
  "एक सप्ताह के चुने 3–7 दिन शामिल हैं। तैयार होने पर खुद नवीनीकरण करें।",
  "ଗୋଟିଏ ସପ୍ତାହର ବଛାଯାଇଥିବା ୩–୭ ଦିନ ଅନ୍ତର୍ଭୁକ୍ତ। ସୁବିଧା ହେଲେ ନିଜେ ନବୀକରଣ କରନ୍ତୁ।"
 ],
 "Need to skip a day?": [
  "एक दिन छोड़ना है?",
  "ଗୋଟିଏ ଦିନ ଛାଡ଼ିବେ?"
 ],
 "Cancel at least four hours before delivery. Eligible paid value, less the ₹5 processing fee, returns to your Paustik wallet.": [
  "डिलीवरी से कम से कम चार घंटे पहले रद्द करें। पात्र राशि से ₹5 काटकर वॉलेट में लौटेगी।",
  "ଡେଲିଭରିର ଅତିକମରେ ଚାରି ଘଣ୍ଟା ପୂର୍ବରୁ ବାତିଲ୍ କରନ୍ତୁ। ଯୋଗ୍ୟ ରାଶିରୁ ₹୫ କଟି ୱାଲେଟ୍‌କୁ ଫେରିବ।"
 ],
 "Pilot payments": [
  "पायलट भुगतान",
  "ପାଇଲଟ୍ ଦେୟ"
 ],
 "Existing wallet credit is used first. Online checkout is not connected; any remaining amount is due outside the app.": [
  "पहले वॉलेट राशि लगेगी। ऑनलाइन चेकआउट जुड़ा नहीं है; बाकी राशि ऐप से बाहर देय है।",
  "ପ୍ରଥମେ ୱାଲେଟ୍ ରାଶି ଲାଗିବ। ଅନଲାଇନ୍ ଚେକଆଉଟ୍ ଯୋଡ଼ା ହୋଇନାହିଁ; ବାକି ରାଶି ଆପ୍ ବାହାରେ ଦେୟ।"
 ],
 "Need help with your subscription? →": [
  "सदस्यता में सहायता चाहिए? →",
  "ସବସ୍କ୍ରିପସନ୍‌ରେ ସାହାଯ୍ୟ ଦରକାର? →"
 ],
 "Administrator authenticator →": [
  "प्रशासक प्रमाणीकरण ऐप →",
  "ପ୍ରଶାସକ ପ୍ରମାଣୀକରଣ ଆପ୍ →"
 ],
 "← Back to workspace": [
  "← कार्यक्षेत्र पर लौटें",
  "← କାର୍ଯ୍ୟକ୍ଷେତ୍ରକୁ ଫେରନ୍ତୁ"
 ],
 "Search kitchens or meals": [
  "रसोई या भोजन खोजें",
  "ରୋଷେଇଘର ବା ଭୋଜନ ଖୋଜନ୍ତୁ"
 ],
 "Filters": [
  "फ़िल्टर",
  "ଫିଲ୍ଟର୍"
 ],
 "Order type": [
  "ऑर्डर का प्रकार",
  "ଅର୍ଡର୍ ପ୍ରକାର"
 ],
 "All kitchens": [
  "सभी रसोइयाँ",
  "ସମସ୍ତ ରୋଷେଇଘର"
 ],
 "Cuisine": [
  "पाक शैली",
  "ରନ୍ଧନ ଶୈଳୀ"
 ],
 "All cuisines": [
  "सभी पाक शैलियाँ",
  "ସମସ୍ତ ରନ୍ଧନ ଶୈଳୀ"
 ],
 "Meal budget": [
  "भोजन का बजट",
  "ଭୋଜନ ବଜେଟ୍"
 ],
 "Any price": [
  "कोई भी कीमत",
  "ଯେକୌଣସି ମୂଲ୍ୟ"
 ],
 "Up to ₹79": [
  "₹79 तक",
  "₹୭୯ ପର୍ଯ୍ୟନ୍ତ"
 ],
 "Up to ₹99": [
  "₹99 तक",
  "₹୯୯ ପର୍ଯ୍ୟନ୍ତ"
 ],
 "Sort kitchens": [
  "रसोइयों का क्रम",
  "ରୋଷେଇଘରର କ୍ରମ"
 ],
 "Nearest first": [
  "पहले सबसे पास",
  "ପ୍ରଥମେ ସବୁଠାରୁ ନିକଟ"
 ],
 "Highest rated": [
  "सबसे अधिक रेटिंग",
  "ସର୍ବାଧିକ ରେଟିଂ"
 ],
 "Lowest meal price": [
  "सबसे कम कीमत",
  "ସର୍ବନିମ୍ନ ମୂଲ୍ୟ"
 ],
 "Saved kitchens": [
  "सहेजी रसोइयाँ",
  "ସଞ୍ଚିତ ରୋଷେଇଘର"
 ],
 "Clear filters": [
  "फ़िल्टर हटाएँ",
  "ଫିଲ୍ଟର୍ ହଟାନ୍ତୁ"
 ],
 "Kitchen view": [
  "रसोई दृश्य",
  "ରୋଷେଇଘର ଦୃଶ୍ୟ"
 ],
 "List": [
  "सूची",
  "ତାଲିକା"
 ],
 "Grid": [
  "ग्रिड",
  "ଗ୍ରିଡ୍"
 ],
 "{count} kitchens available": [
  "{count} रसोइयाँ उपलब्ध",
  "{count} ରୋଷେଇଘର ଉପଲବ୍ଧ"
 ],
 "Browse sample menus": [
  "नमूना मेन्यू देखें",
  "ନମୁନା ମେନୁ ଦେଖନ୍ତୁ"
 ],
 "Sample kitchens, menus and subscription prices. No orders are created.": [
  "नमूना रसोइयाँ, मेन्यू और कीमतें। ऑर्डर नहीं बनेंगे।",
  "ନମୁନା ରୋଷେଇଘର, ମେନୁ ଓ ଦାମ। ଅର୍ଡର୍ ହେବ ନାହିଁ।"
 ],
 "Discover Paustik": [
  "Paustik देखें",
  "Paustik ଦେଖନ୍ତୁ"
 ],
 "Carousel": [
  "कैरसेल",
  "କାରୋସେଲ୍"
 ],
 "Previous slide": [
  "पिछली झलक",
  "ପୂର୍ବ ଝଲକ"
 ],
 "Choose a feature": [
  "सुविधा चुनें",
  "ସୁବିଧା ବାଛନ୍ତୁ"
 ],
 "Next slide": [
  "अगली झलक",
  "ପରବର୍ତ୍ତୀ ଝଲକ"
 ],
 "One good meal. Just when you need it.": [
  "अच्छा भोजन। जब ज़रूरत हो।",
  "ଭଲ ଭୋଜନ। ଯେତେବେଳେ ଦରକାର।"
 ],
 "Choose a freshly prepared meal for one day. No subscription needed.": [
  "एक दिन के लिए ताज़ा भोजन चुनें। सदस्यता ज़रूरी नहीं।",
  "ଗୋଟିଏ ଦିନ ପାଇଁ ତାଜା ଭୋଜନ ବାଛନ୍ତୁ। ସବସ୍କ୍ରିପସନ୍ ଦରକାର ନାହିଁ।"
 ],
 "Homemade favourites, close to you.": [
  "घर के पसंदीदा स्वाद, आपके पास।",
  "ଘରୋଇ ପସନ୍ଦର ସ୍ୱାଦ, ଆପଣଙ୍କ ନିକଟରେ।"
 ],
 "Discover sattu, sweets and pickles from nearby Mother Kitchens.": [
  "पास की माँ रसोइयों से सत्तू, मिठाइयाँ और अचार चुनें।",
  "ନିକଟର ମା’ଙ୍କ ରୋଷେଇଘରୁ ସତ୍ତୁ, ମିଠା ଓ ଆଚାର ବାଛନ୍ତୁ।"
 ],
 "Choose your Mother Kitchen and plan 3–7 meal days.": [
  "अपनी माँ रसोई चुनें और 3–7 दिन का भोजन तय करें।",
  "ମା’ଙ୍କ ରୋଷେଇଘର ବାଛି ୩–୭ ଦିନର ଭୋଜନ ଯୋଜନା କରନ୍ତୁ।"
 ],
 "By": [
  "द्वारा",
  "ଦ୍ୱାରା"
 ],
 "km": [
  "किमी",
  "କିମି"
 ],
 "this week": [
  "इस सप्ताह",
  "ଏହି ସପ୍ତାହ"
 ],
 "No published meals in this area yet.": [
  "इस क्षेत्र में अभी कोई प्रकाशित भोजन नहीं है।",
  "ଏହି ଅଞ୍ଚଳରେ ଏବେ ପ୍ରକାଶିତ ଭୋଜନ ନାହିଁ।"
 ],
 "Kitchens near you": [
  "आपके पास की रसोइयाँ",
  "ଆପଣଙ୍କ ନିକଟର ରୋଷେଇଘର"
 ],
 "Explore mother-led kitchens": [
  "माँ की रसोइयाँ देखें",
  "ମା’ଙ୍କ ରୋଷେଇଘର ଦେଖନ୍ତୁ"
 ],
 "No kitchens match these filters": [
  "इन फ़िल्टर में कोई रसोई नहीं मिली",
  "ଏହି ଫିଲ୍ଟର୍‌ରେ କୌଣସି ରୋଷେଇଘର ମିଳିଲା ନାହିଁ"
 ],
 "Kitchen availability is temporarily unavailable": [
  "अभी रसोई की उपलब्धता नहीं मिल रही",
  "ଏବେ ରୋଷେଇଘର ଉପଲବ୍ଧତା ମିଳୁନାହିଁ"
 ],
 "Delivery · first delivery free": [
  "डिलीवरी · पहली डिलीवरी मुफ्त",
  "ଡେଲିଭରି · ପ୍ରଥମ ଡେଲିଭରି ମାଗଣା"
 ],
 "Delivery · {distance} km estimate": [
  "डिलीवरी · लगभग {distance} किमी",
  "ଡେଲିଭରି · ପ୍ରାୟ {distance} କିମି"
 ],
 "SATTU": [
  "सत्तू",
  "ସତ୍ତୁ"
 ],
 "SWEETS": [
  "मिठाइयाँ",
  "ମିଠା"
 ],
 "PICKLES": [
  "अचार",
  "ଆଚାର"
 ],
 "OTHER": [
  "अन्य",
  "ଅନ୍ୟ"
 ]
});
Object.assign(uiTranslations,{
 "New": [
  "नया",
  "ନୂଆ"
 ],
 "Sample availability": [
  "नमूना उपलब्धता",
  "ନମୁନା ଉପଲବ୍ଧତା"
 ],
 "{count} servings left": [
  "{count} परोस बाकी",
  "{count} ପରିବେଷଣ ବାକି"
 ],
 "Courier: {name}": [
  "डिलीवरी साथी: {name}",
  "ଡେଲିଭରି ସାଥୀ: {name}"
 ],
 "Waiting for a courier assignment.": [
  "डिलीवरी साथी के आवंटन की प्रतीक्षा।",
  "ଡେଲିଭରି ସାଥୀ ନିଯୁକ୍ତିକୁ ଅପେକ୍ଷା।"
 ],
 "Current courier position is available.": [
  "डिलीवरी साथी का वर्तमान स्थान उपलब्ध है।",
  "ଡେଲିଭରି ସାଥୀଙ୍କ ବର୍ତ୍ତମାନ ଅବସ୍ଥାନ ଉପଲବ୍ଧ।"
 ],
 "{distance} km from your delivery pin in a straight line.": [
  "आपके पिन से सीधी दूरी {distance} किमी।",
  "ଆପଣଙ୍କ ପିନ୍‌ରୁ ସିଧା ଦୂରତା {distance} କିମି।"
 ],
 "Sattu, chhena poda, pickles…": [
  "सत्तू, छेना पोड़ा, अचार…",
  "ସତ୍ତୁ, ଛେନାପୋଡ଼, ଆଚାର…"
 ],
 "Menu coming soon": [
  "मेन्यू जल्द आएगा",
  "ମେନୁ ଶୀଘ୍ର ଆସିବ"
 ],
 "Checking delivery partners…": [
  "डिलीवरी साथी जाँचे जा रहे हैं…",
  "ଡେଲିଭରି ସାଥୀ ଯାଞ୍ଚ ହେଉଛି…"
 ],
 "A delivery partner is online. Availability is checked again when you book.": [
  "डिलीवरी साथी ऑनलाइन है। बुकिंग पर फिर जाँच होगी।",
  "ଡେଲିଭରି ସାଥୀ ଅନଲାଇନ୍ ଅଛନ୍ତି। ବୁକିଂ ବେଳେ ପୁଣି ଯାଞ୍ଚ ହେବ।"
 ],
 "This menu is currently unavailable.": [
  "यह मेन्यू अभी उपलब्ध नहीं है।",
  "ଏହି ମେନୁ ଏବେ ଉପଲବ୍ଧ ନାହିଁ।"
 ],
 "Could not check delivery availability. Please refresh.": [
  "डिलीवरी की उपलब्धता नहीं मिली। रीफ्रेश करें।",
  "ଡେଲିଭରି ଉପଲବ୍ଧତା ମିଳିଲା ନାହିଁ। ପୁଣି ଖୋଲନ୍ତୁ।"
 ],
 "Non vegetarian": [
  "मांसाहारी",
  "ଆମିଷ"
 ],
 "BREAKFAST": [
  "नाश्ता",
  "ଜଳଖିଆ"
 ],
 "LUNCH": [
  "दोपहर का भोजन",
  "ମଧ୍ୟାହ୍ନ ଭୋଜନ"
 ],
 "DINNER": [
  "रात का भोजन",
  "ରାତ୍ରି ଭୋଜନ"
 ],
 "KITCHEN_REVIEW": [
  "रसोई की समीक्षा बाकी",
  "ରୋଷେଇଘରର ସମୀକ୍ଷା ବାକି"
 ],
 "CUSTOMER_CONFIRM": [
  "ग्राहक की पुष्टि बाकी",
  "ଗ୍ରାହକଙ୍କ ପୁଷ୍ଟି ବାକି"
 ],
 "EXPIRED": [
  "समय समाप्त",
  "ସମୟ ଶେଷ"
 ],
 "DECLINED": [
  "अस्वीकृत",
  "ଅଗ୍ରାହ୍ୟ"
 ],
 "REQUEST": [
  "अनुरोध",
  "ଅନୁରୋଧ"
 ],
 "CHECKOUT": [
  "चेकआउट",
  "ଚେକଆଉଟ୍"
 ],
 "COUNTER": [
  "समय बदलने का अनुरोध",
  "ସମୟ ବଦଳାଇବା ଅନୁରୋଧ"
 ],
 "OFFER": [
  "प्रस्ताव",
  "ପ୍ରସ୍ତାବ"
 ],
 "ACCEPT": [
  "स्वीकार",
  "ଗ୍ରହଣ"
 ],
 "CUSTOMER": [
  "ग्राहक",
  "ଗ୍ରାହକ"
 ],
 "MOTHER": [
  "माँ रसोई साझेदार",
  "ମା’ଙ୍କ ରୋଷେଇଘର ସାଥୀ"
 ],
 "Wallet credit is used first. Any remaining amount appears in checkout.": [
  "पहले वॉलेट राशि लगेगी। बाकी राशि चेकआउट में दिखेगी।",
  "ପ୍ରଥମେ ୱାଲେଟ୍ ରାଶି ଲାଗିବ। ବାକି ରାଶି ଚେକଆଉଟ୍‌ରେ ଦେଖାଯିବ।"
 ]
});
Object.assign(uiTranslations,{
 "Delivery eligibility is confirmed for real kitchens using your saved pin.": [
  "वास्तविक रसोई की डिलीवरी आपके सहेजे पिन से जाँची जाती है।",
  "ବାସ୍ତବ ରୋଷେଇଘରର ଡେଲିଭରି ଆପଣଙ୍କ ସଞ୍ଚିତ ପିନ୍‌ରୁ ଯାଞ୍ଚ ହୁଏ।"
 ],
 "Your saved pin is outside the 25 km delivery area. You can browse; update your location before booking.": [
  "आपका पिन 25 किमी क्षेत्र से बाहर है। देख सकते हैं; बुकिंग से पहले स्थान बदलें।",
  "ଆପଣଙ୍କ ପିନ୍ ୨୫ କିମି ଅଞ୍ଚଳ ବାହାରେ। ଦେଖିପାରିବେ; ବୁକିଂ ପୂର୍ବରୁ ଅବସ୍ଥାନ ବଦଳାନ୍ତୁ।"
 ],
 "This kitchen serves your pin within its {radius} km area.": [
  "यह रसोई आपके पिन तक {radius} किमी क्षेत्र में पहुँचाती है।",
  "ଏହି ରୋଷେଇଘର {radius} କିମି ଅଞ୍ଚଳରେ ଆପଣଙ୍କ ପିନ୍‌କୁ ପହଞ୍ଚାଏ।"
 ],
 "Add your delivery pin to confirm this kitchen can reach you.": [
  "इस रसोई की डिलीवरी जाँचने के लिए अपना पिन जोड़ें।",
  "ଏହି ରୋଷେଇଘରର ଡେଲିଭରି ଯାଞ୍ଚ ପାଇଁ ପିନ୍ ଯୋଡ଼ନ୍ତୁ।"
 ],
 "New kitchen": [
  "नई रसोई",
  "ନୂଆ ରୋଷେଇଘର"
 ],
 "Your drop-off pin is shared only with the courier assigned to your order.": [
  "आपका डिलीवरी पिन केवल नियुक्त डिलीवरी साथी को दिखता है।",
  "ଆପଣଙ୍କ ଡେଲିଭରି ପିନ୍ କେବଳ ନିଯୁକ୍ତ ଡେଲିଭରି ସାଥୀଙ୍କୁ ଦେଖାଯାଏ।"
 ],
 "A precise drop-off pin lets the courier verify delivery at the right address.": [
  "सही पिन डिलीवरी साथी को सही पते की पुष्टि करने में मदद करता है।",
  "ସଠିକ୍ ପିନ୍ ଡେଲିଭରି ସାଥୀଙ୍କୁ ଠିକ୍ ଠିକଣା ଯାଞ୍ଚରେ ସାହାଯ୍ୟ କରେ।"
 ],
 "{count} unread": [
  "{count} अपठित",
  "{count} ଅପଠିତ"
 ],
 "Enter code": [
  "कोड डालें",
  "କୋଡ୍ ଲେଖନ୍ତୁ"
 ],
 "View {kitchen}, menu and subscriptions": [
  "{kitchen} का मेन्यू और सदस्यता देखें",
  "{kitchen}ର ମେନୁ ଓ ସବସ୍କ୍ରିପସନ୍ ଦେଖନ୍ତୁ"
 ],
 "Product delivery time requested": [
  "उत्पाद के डिलीवरी समय का अनुरोध",
  "ଉତ୍ପାଦ ଡେଲିଭରି ସମୟ ଅନୁରୋଧ"
 ],
 "Product delivery request updated": [
  "उत्पाद डिलीवरी अनुरोध अपडेट",
  "ଉତ୍ପାଦ ଡେଲିଭରି ଅନୁରୋଧ ଅପଡେଟ୍"
 ],
 "Product order confirmed": [
  "उत्पाद ऑर्डर की पुष्टि",
  "ଉତ୍ପାଦ ଅର୍ଡର୍ ପୁଷ୍ଟି"
 ],
 "Product checkout completed": [
  "उत्पाद चेकआउट पूरा",
  "ଉତ୍ପାଦ ଚେକଆଉଟ୍ ସମ୍ପୂର୍ଣ୍ଣ"
 ],
 "New meal order": [
  "नया भोजन ऑर्डर",
  "ନୂଆ ଭୋଜନ ଅର୍ଡର୍"
 ],
 "Meal order placed": [
  "भोजन ऑर्डर दर्ज हुआ",
  "ଭୋଜନ ଅର୍ଡର୍ ହୋଇଛି"
 ]
});
Object.assign(uiTranslations,{
 "Send code using": [
  "कोड भेजने का तरीका",
  "କୋଡ୍ ପଠାଇବା ଉପାୟ"
 ],
 "Welcome back": [
  "वापस स्वागत है",
  "ପୁଣି ସ୍ୱାଗତ"
 ],
 "Sign in to Paustik": [
  "Paustik में साइन इन करें",
  "Paustik ରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ"
 ],
 "Sign in as a customer to continue with the kitchen you selected.": [
  "चुनी रसोई के लिए ग्राहक खाते से साइन इन करें।",
  "ବଛାଯାଇଥିବା ରୋଷେଇଘର ପାଇଁ ଗ୍ରାହକ ଖାତାରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।"
 ],
 "Testing without SMS?": [
  "बिना एसएमएस परीक्षण?",
  "ଏସଏମଏସ୍ ବିନା ପରୀକ୍ଷା?"
 ],
 "Open a separate demo profile with an on-screen code": [
  "स्क्रीन पर कोड वाले अलग डेमो खाते से खोलें",
  "ସ୍କ୍ରିନ୍‌ରେ କୋଡ୍ ଥିବା ଅଲଗା ଡେମୋ ଖାତା ଖୋଲନ୍ତୁ"
 ],
 "Phone sign-in below will be available once messaging is activated. For now, choose email/password or a demo profile above.": [
  "संदेश सेवा चालू होने पर फोन साइन-इन उपलब्ध होगा। अभी ईमेल/पासवर्ड या डेमो खाता चुनें।",
  "ବାର୍ତ୍ତା ସେବା ଚାଲୁ ହେଲେ ଫୋନ୍ ସାଇନ୍-ଇନ୍ ଉପଲବ୍ଧ ହେବ। ଏବେ ଇମେଲ୍/ପାସୱାର୍ଡ ବା ଡେମୋ ଖାତା ବାଛନ୍ତୁ।"
 ],
 "Your saved account role opens your customer, mother or delivery dashboard automatically. Partner accounts awaiting approval open their application status.": [
  "आपकी भूमिका के अनुसार ग्राहक, माँ या डिलीवरी डैशबोर्ड खुलेगा। स्वीकृति लंबित होने पर आवेदन की स्थिति दिखेगी।",
  "ଆପଣଙ୍କ ଭୂମିକା ଅନୁସାରେ ଗ୍ରାହକ, ମା’ ବା ଡେଲିଭରି ଡ୍ୟାସବୋର୍ଡ ଖୋଲିବ। ଅନୁମୋଦନ ବାକି ଥିଲେ ଆବେଦନ ସ୍ଥିତି ଦେଖାଯିବ।"
 ],
 "Indian numbers can use 10 digits or include +91.": [
  "भारतीय नंबर 10 अंक या +91 के साथ लिखें।",
  "ଭାରତୀୟ ନମ୍ବର ୧୦ ଅଙ୍କ ବା +91 ସହ ଲେଖନ୍ତୁ।"
 ],
 "SMS and WhatsApp delivery are pending activation. Demo codes are available only through the separate demo link above.": [
  "एसएमएस और WhatsApp सक्रिय होना बाकी है। डेमो कोड ऊपर दिए अलग डेमो लिंक पर मिलते हैं।",
  "ଏସଏମଏସ୍ ଓ WhatsApp ସକ୍ରିୟ ହେବା ବାକି। ଡେମୋ କୋଡ୍ ଉପର ଅଲଗା ଡେମୋ ଲିଙ୍କରେ ମିଳେ।"
 ],
 "6-digit verification code": [
  "6 अंकों का सत्यापन कोड",
  "୬ ଅଙ୍କର ଯାଞ୍ଚ କୋଡ୍"
 ],
 "Paustik preview code:": [
  "Paustik पूर्वावलोकन कोड:",
  "Paustik ପୂର୍ବଦର୍ଶନ କୋଡ୍:"
 ],
 "Codes expire shortly and can be used once.": [
  "कोड जल्द समाप्त होते हैं और एक बार उपयोग होते हैं।",
  "କୋଡ୍ ଶୀଘ୍ର ଶେଷ ହୁଏ ଓ ଥରେ ବ୍ୟବହାର ହୁଏ।"
 ],
 "Prefer a password?": [
  "पासवर्ड से प्रवेश करें?",
  "ପାସୱାର୍ଡରେ ପ୍ରବେଶ କରିବେ?"
 ],
 "Sign in with email": [
  "ईमेल से साइन इन करें",
  "ଇମେଲ୍‌ରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ"
 ],
 "Need a fresh email verification link?": [
  "नया ईमेल सत्यापन लिंक चाहिए?",
  "ନୂଆ ଇମେଲ୍ ଯାଞ୍ଚ ଲିଙ୍କ ଦରକାର?"
 ],
 "Administrator?": [
  "प्रशासक हैं?",
  "ପ୍ରଶାସକ କି?"
 ],
 "New to Paustik?": [
  "Paustik पर नए हैं?",
  "Paustik ରେ ନୂଆ କି?"
 ],
 "Create an account": [
  "खाता बनाएँ",
  "ଖାତା ଖୋଲନ୍ତୁ"
 ],
 "Need another verification link?": [
  "दूसरा सत्यापन लिंक चाहिए?",
  "ଆଉ ଏକ ଯାଞ୍ଚ ଲିଙ୍କ ଦରକାର?"
 ],
 "Open local verification link": [
  "स्थानीय सत्यापन लिंक खोलें",
  "ସ୍ଥାନୀୟ ଯାଞ୍ଚ ଲିଙ୍କ ଖୋଲନ୍ତୁ"
 ],
 "Join the neighbourhood table": [
  "पड़ोस के भोजन से जुड़ें",
  "ପଡ଼ୋଶର ଭୋଜନରେ ଯୋଗ ଦିଅନ୍ତୁ"
 ],
 "Create your account": [
  "अपना खाता बनाएँ",
  "ନିଜ ଖାତା ଖୋଲନ୍ତୁ"
 ],
 "Verify this development email": [
  "यह विकास ईमेल सत्यापित करें",
  "ଏହି ବିକାଶ ଇମେଲ୍ ଯାଞ୍ଚ କରନ୍ତୁ"
 ],
 "Check your inbox and spam folder at": [
  "यहाँ अपना इनबॉक्स और स्पैम देखें",
  "ଏଠାରେ ଇନବକ୍ସ ଓ ସ୍ପାମ୍ ଦେଖନ୍ତୁ"
 ],
 ". If no email arrives, request another link below.": [
  "। ईमेल न आए तो नीचे दूसरा लिंक माँगें।",
  "। ଇମେଲ୍ ନଆସିଲେ ତଳେ ଆଉ ଏକ ଲିଙ୍କ ମାଗନ୍ତୁ।"
 ],
 "After confirming your email,": [
  "ईमेल की पुष्टि के बाद,",
  "ଇମେଲ୍ ପୁଷ୍ଟି ପରେ,"
 ],
 "sign in with your password": [
  "पासवर्ड से साइन इन करें",
  "ପାସୱାର୍ଡରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ"
 ],
 "Delivery contact number": [
  "डिलीवरी संपर्क नंबर",
  "ଡେଲିଭରି ଯୋଗାଯୋଗ ନମ୍ବର"
 ],
 "Email": [
  "ईमेल",
  "ଇମେଲ୍"
 ],
 "8+ characters with uppercase, lowercase and a number.": [
  "8+ अक्षर: बड़ा अक्षर, छोटा अक्षर और अंक।",
  "୮+ ଅକ୍ଷର: ବଡ଼ ଅକ୍ଷର, ଛୋଟ ଅକ୍ଷର ଓ ସଂଖ୍ୟା।"
 ],
 "Kitchen name": [
  "रसोई का नाम",
  "ରୋଷେଇଘର ନାମ"
 ],
 "Cooking specialties": [
  "खाना बनाने की विशेषताएँ",
  "ରନ୍ଧନର ବିଶେଷତା"
 ],
 "Meals you can prepare per day": [
  "प्रतिदिन बना सकने वाले भोजन",
  "ପ୍ରତିଦିନ ପ୍ରସ୍ତୁତ କରିପାରୁଥିବା ଭୋଜନ"
 ],
 "Available lunch days": [
  "दोपहर के भोजन के उपलब्ध दिन",
  "ମଧ୍ୟାହ୍ନ ଭୋଜନର ଉପଲବ୍ଧ ଦିନ"
 ],
 "Separate days with commas.": [
  "दिनों को कॉमा से अलग करें।",
  "ଦିନଗୁଡ଼ିକୁ କମା ଦେଇ ଅଲଗା କରନ୍ତୁ।"
 ],
 "Lunch service window": [
  "दोपहर की सेवा का समय",
  "ମଧ୍ୟାହ୍ନ ସେବା ସମୟ"
 ],
 "Vehicle type": [
  "वाहन का प्रकार",
  "ଯାନ ପ୍ରକାର"
 ],
 "Select vehicle": [
  "वाहन चुनें",
  "ଯାନ ବାଛନ୍ତୁ"
 ],
 "Bicycle": [
  "साइकिल",
  "ସାଇକେଲ୍"
 ],
 "Scooter": [
  "स्कूटर",
  "ସ୍କୁଟର୍"
 ],
 "Motorcycle": [
  "मोटरसाइकिल",
  "ମୋଟରସାଇକେଲ୍"
 ],
 "Car": [
  "कार",
  "କାର୍"
 ],
 "Street address": [
  "सड़क का पता",
  "ରାସ୍ତା ଠିକଣା"
 ],
 "Locality / neighbourhood": [
  "इलाका / पड़ोस",
  "ସ୍ଥାନୀୟ ଅଞ୍ଚଳ / ପଡ଼ୋଶ"
 ],
 "City": [
  "शहर",
  "ସହର"
 ],
 "PIN code": [
  "पिन कोड",
  "ପିନ୍ କୋଡ୍"
 ],
 "Your application will be reviewed after email confirmation.": [
  "ईमेल पुष्टि के बाद आवेदन की समीक्षा होगी।",
  "ଇମେଲ୍ ପୁଷ୍ଟି ପରେ ଆବେଦନ ସମୀକ୍ଷା ହେବ।"
 ],
 "Already registered?": [
  "पहले से पंजीकृत हैं?",
  "ପୂର୍ବରୁ ପଞ୍ଜୀକୃତ କି?"
 ]
});
Object.assign(uiTranslations, {
 "Your neighbourhood": ["आपका पड़ोस", "ଆପଣଙ୍କ ପଡ଼ୋଶ"],
 "Your cooking. Their school lunch.": ["आपका बनाया खाना। उनका स्कूल का भोजन।", "ଆପଣଙ୍କ ରନ୍ଧା। ତାଙ୍କ ସ୍କୁଲ୍ ମଧ୍ୟାହ୍ନ ଭୋଜନ।"]
});
Object.assign(uiTranslations,{
 "Your neighbourhood":["आपका पड़ोस","ଆପଣଙ୍କ ପଡ଼ୋଶ"],
 "Welcome back to Paustik.":["Paustik में फिर से स्वागत है।","ପୌଷ୍ଟିକକୁ ପୁଣି ସ୍ୱାଗତ।"],
 "Email sign in":["ईमेल से साइन इन","ଇମେଲ୍‌ରେ ସାଇନ୍ ଇନ୍"],
 "Need help?":["मदद चाहिए?","ସାହାଯ୍ୟ ଦରକାର କି?"],
 "Resend confirmation email":["पुष्टि ईमेल दोबारा भेजें","ପୁଷ୍ଟି ଇମେଲ୍ ପୁଣି ପଠାନ୍ତୁ"],
 "After customer sign-in, your selected kitchen will reopen.":["साइन इन के बाद आपकी चुनी हुई रसोई फिर खुलेगी।","ସାଇନ୍ ଇନ୍ ପରେ ଆପଣ ବାଛିଥିବା ରୋଷେଇଘର ପୁଣି ଖୋଲିବ।"]
});
Object.assign(uiTranslations,{
 "Your product shop at a glance":["आपकी उत्पाद दुकान की झलक","ଆପଣଙ୍କ ଉତ୍ପାଦ ଦୋକାନର ଝଲକ"],
 "Made at home. Shared nearby.":["घर पर बना। पड़ोस तक पहुँचा।","ଘରେ ତିଆରି। ପଡ଼ୋଶରେ ପହଞ୍ଚେ।"],
 "List your favourites. Confirm requests. Prepare with care.":["अपने उत्पाद जोड़ें। अनुरोध स्वीकारें। प्यार से तैयार करें।","ଉତ୍ପାଦ ଯୋଡ଼ନ୍ତୁ। ଅନୁରୋଧ ଗ୍ରହଣ କରନ୍ତୁ। ଯତ୍ନରେ ତିଆରି କରନ୍ତୁ।"],
 "Listed products":["सूचीबद्ध उत्पाद","ତାଲିକାଭୁକ୍ତ ଉତ୍ପାଦ"],
 "Active requests":["सक्रिय अनुरोध","ଚାଲୁଥିବା ଅନୁରୋଧ"],
 "New requests will appear here for you to review.":["नए अनुरोध समीक्षा के लिए यहाँ दिखेंगे।","ସମୀକ୍ଷା ପାଇଁ ନୂଆ ଅନୁରୋଧ ଏଠାରେ ଦେଖାଯିବ।"]
});
Object.assign(uiTranslations,{
 "Start your Mother Kitchen": [
  "अपनी Mother Kitchen शुरू करें",
  "ନିଜ ମା’ଙ୍କ ରୋଷେଇଘର ଆରମ୍ଭ କରନ୍ତୁ"
 ],
 "A food business can begin at her own kitchen table. More choice over her hours, less need to sell outside, and a chance to earn from skills her neighbourhood can value.": [
  "अपनी रसोई से खाद्य व्यवसाय की शुरुआत। अपने समय पर अधिक नियंत्रण, बाहर बेचने की कम जरूरत और अपने हुनर से पड़ोस में कमाने का अवसर।",
  "ନିଜ ରୋଷେଇଘରୁ ଖାଦ୍ୟ ବ୍ୟବସାୟର ଆରମ୍ଭ। ନିଜ ସମୟ ଉପରେ ଅଧିକ ନିୟନ୍ତ୍ରଣ, ବାହାରେ ବିକ୍ରି କରିବାର କମ୍ ଆବଶ୍ୟକତା ଓ ନିଜ ଦକ୍ଷତାରୁ ପଡ଼ୋଶରେ ରୋଜଗାରର ସୁଯୋଗ।"
 ],
 "FSSAI food registration & licence": [
  "FSSAI खाद्य पंजीकरण और लाइसेंस",
  "FSSAI ଖାଦ୍ୟ ପଞ୍ଜୀକରଣ ଓ ଲାଇସେନ୍ସ"
 ],
 "Starting at home? Follow the guide, apply on FoSCoS, then upload your certificate for review.": [
  "घर से शुरुआत? गाइड पढ़ें, FoSCoS पर आवेदन करें और प्रमाणपत्र समीक्षा के लिए अपलोड करें।",
  "ଘରୁ ଆରମ୍ଭ କରୁଛନ୍ତି? ଗାଇଡ୍ ପଢ଼ନ୍ତୁ, FoSCoSରେ ଆବେଦନ କରି ପ୍ରମାଣପତ୍ର ସମୀକ୍ଷା ପାଇଁ ଅପଲୋଡ୍ କରନ୍ତୁ।"
 ],
 "Apply on FoSCoS": [
  "FoSCoS पर आवेदन करें",
  "FoSCoSରେ ଆବେଦନ କରନ୍ତୁ"
 ],
 "Certificate has perpetual validity / no expiry date": [
  "प्रमाणपत्र की स्थायी वैधता / समाप्ति तिथि नहीं है",
  "ପ୍ରମାଣପତ୍ରର ସ୍ଥାୟୀ ବୈଧତା / ମିଆଦ ତାରିଖ ନାହିଁ"
 ],
 "Expiry date printed on certificate": [
  "प्रमाणपत्र पर छपी समाप्ति तिथि",
  "ପ୍ରମାଣପତ୍ରରେ ଲେଖା ମିଆଦ ତାରିଖ"
 ],
 "Use the validity stated on your certificate. Paustik will review the document before approval.": [
  "प्रमाणपत्र पर दी गई वैधता लिखें। मंजूरी से पहले Paustik दस्तावेज़ की समीक्षा करेगा।",
  "ପ୍ରମାଣପତ୍ରର ବୈଧତା ଦିଅନ୍ତୁ। ଅନୁମୋଦନ ପୂର୍ବରୁ ପୌଷ୍ଟିକ ଦସ୍ତାବିଜ ସମୀକ୍ଷା କରିବ।"
 ],
 "FSSAI number recorded": [
  "FSSAI नंबर दर्ज है",
  "FSSAI ନମ୍ବର ରେକର୍ଡ ହୋଇଛି"
 ],
 "FSSAI certificate status": [
  "FSSAI प्रमाणपत्र की स्थिति",
  "FSSAI ପ୍ରମାଣପତ୍ର ଅବସ୍ଥା"
 ],
 "Awaiting document review": [
  "दस्तावेज़ समीक्षा की प्रतीक्षा",
  "ଦସ୍ତାବିଜ ସମୀକ୍ଷା ଅପେକ୍ଷାରେ"
 ],
 "No expiry date supplied · check certificate": [
  "समाप्ति तिथि नहीं दी गई · प्रमाणपत्र जाँचें",
  "ମିଆଦ ତାରିଖ ଦିଆଯାଇନାହିଁ · ପ୍ରମାଣପତ୍ର ଯାଞ୍ଚ କରନ୍ତୁ"
 ],
 "Expires": [
  "समाप्ति",
  "ମିଆଦ"
 ],
 "Photos and licence documents are private to the kitchen account and Paustik administrators. Document approval records an operations review.": [
  "फ़ोटो और लाइसेंस दस्तावेज़ केवल रसोई खाते और Paustik प्रशासकों के लिए हैं। दस्तावेज़ स्वीकृति संचालन समीक्षा है।",
  "ଫଟୋ ଓ ଲାଇସେନ୍ସ ଦସ୍ତାବିଜ କେବଳ ରୋଷେଇଘର ଖାତା ଓ ପୌଷ୍ଟିକ ପ୍ରଶାସକଙ୍କ ପାଇଁ। ଦସ୍ତାବିଜ ଅନୁମୋଦନ ଏକ ପରିଚାଳନା ସମୀକ୍ଷା।"
 ],
 "Evidence type": [
  "प्रमाण का प्रकार",
  "ପ୍ରମାଣ ପ୍ରକାର"
 ],
 "Prepared meal / packing photo": [
  "तैयार भोजन / पैकिंग की फ़ोटो",
  "ପ୍ରସ୍ତୁତ ଭୋଜନ / ପ୍ୟାକିଂ ଫଟୋ"
 ],
 "Kitchen and hygiene photo": [
  "रसोई और स्वच्छता की फ़ोटो",
  "ରୋଷେଇଘର ଓ ପରିଚ୍ଛନ୍ନତା ଫଟୋ"
 ],
 "FSSAI licence photo": [
  "FSSAI लाइसेंस की फ़ोटो",
  "FSSAI ଲାଇସେନ୍ସ ଫଟୋ"
 ],
 "Caption and meal/date reference": [
  "विवरण और भोजन/तारीख का संदर्भ",
  "ବିବରଣୀ ଓ ଭୋଜନ/ତାରିଖ ସନ୍ଦର୍ଭ"
 ],
 "14-digit FSSAI number": [
  "14 अंकों का FSSAI नंबर",
  "୧୪ ଅଙ୍କର FSSAI ନମ୍ବର"
 ],
 "Photo": [
  "फ़ोटो",
  "ଫଟୋ"
 ],
 "Upload for review": [
  "समीक्षा के लिए अपलोड करें",
  "ସମୀକ୍ଷା ପାଇଁ ଅପଲୋଡ୍ କରନ୍ତୁ"
 ],
 "Review ·": [
  "समीक्षा ·",
  "ସମୀକ୍ଷା ·"
 ],
 "Decision": [
  "निर्णय",
  "ନିଷ୍ପତ୍ତି"
 ],
 "Reviewed and approved": [
  "समीक्षा के बाद स्वीकृत",
  "ସମୀକ୍ଷା ପରେ ଅନୁମୋଦିତ"
 ],
 "Needs action": [
  "कार्रवाई ज़रूरी",
  "କାର୍ଯ୍ୟାନୁଷ୍ଠାନ ଦରକାର"
 ],
 "Rejected": [
  "अस्वीकृत",
  "ପ୍ରତ୍ୟାଖ୍ୟାତ"
 ],
 "Review notes": [
  "समीक्षा नोट्स",
  "ସମୀକ୍ଷା ଟିପ୍ପଣୀ"
 ],
 "Record review": [
  "समीक्षा दर्ज करें",
  "ସମୀକ୍ଷା ରେକର୍ଡ କରନ୍ତୁ"
 ],
 "Inspections": [
  "निरीक्षण",
  "ଯାଞ୍ଚ"
 ],
 "Record a completed inspection": [
  "पूरा निरीक्षण दर्ज करें",
  "ସମ୍ପୂର୍ଣ୍ଣ ଯାଞ୍ଚ ରେକର୍ଡ କରନ୍ତୁ"
 ],
 "Inspection time · IST": [
  "निरीक्षण समय · IST",
  "ଯାଞ୍ଚ ସମୟ · IST"
 ],
 "Outcome": [
  "परिणाम",
  "ଫଳାଫଳ"
 ],
 "Pass": [
  "उत्तीर्ण",
  "ସଫଳ"
 ],
 "Fail": [
  "अनुत्तीर्ण",
  "ବିଫଳ"
 ],
 "Inspection score · 0–100": [
  "निरीक्षण अंक · 0–100",
  "ଯାଞ୍ଚ ସ୍କୋର୍ · ୦–୧୦୦"
 ],
 "Evidence and observations": [
  "प्रमाण और अवलोकन",
  "ପ୍ରମାଣ ଓ ପର୍ଯ୍ୟବେକ୍ଷଣ"
 ],
 "Corrective actions": [
  "सुधार की कार्रवाई",
  "ସୁଧାର କାର୍ଯ୍ୟ"
 ],
 "Save inspection": [
  "निरीक्षण सहेजें",
  "ଯାଞ୍ଚ ସଞ୍ଚୟ କରନ୍ତୁ"
 ],
 "No inspection recorded yet.": [
  "अभी कोई निरीक्षण दर्ज नहीं है।",
  "ଏବେ କୌଣସି ଯାଞ୍ଚ ରେକର୍ଡ ହୋଇନାହିଁ।"
 ],
 "Training & follow-ups": [
  "प्रशिक्षण और अनुवर्ती कार्य",
  "ତାଲିମ ଓ ପରବର୍ତ୍ତୀ କାମ"
 ],
 "Assign a training follow-up": [
  "प्रशिक्षण का कार्य सौंपें",
  "ତାଲିମ ପରବର୍ତ୍ତୀ କାମ ଦିଅନ୍ତୁ"
 ],
 "Topic": [
  "विषय",
  "ବିଷୟ"
 ],
 "Action and completion evidence": [
  "कार्य और पूर्णता का प्रमाण",
  "କାର୍ଯ୍ୟ ଓ ସମ୍ପୂର୍ଣ୍ଣତାର ପ୍ରମାଣ"
 ],
 "Due · IST": [
  "अंतिम समय · IST",
  "ଶେଷ ସମୟ · IST"
 ],
 "Assign follow-up": [
  "अनुवर्ती कार्य सौंपें",
  "ପରବର୍ତ୍ତୀ କାମ ଦିଅନ୍ତୁ"
 ],
 "No training follow-ups assigned.": [
  "कोई प्रशिक्षण कार्य नहीं सौंपा गया है।",
  "କୌଣସି ତାଲିମ ପରବର୍ତ୍ତୀ କାମ ଦିଆଯାଇନାହିଁ।"
 ],
 "Due": [
  "अंतिम समय",
  "ଶେଷ ସମୟ"
 ],
 "Confirm completion": [
  "पूर्णता की पुष्टि करें",
  "ସମ୍ପୂର୍ଣ୍ଣତା ପୁଷ୍ଟି କରନ୍ତୁ"
 ],
 "Submit for completion review": [
  "पूर्णता समीक्षा के लिए भेजें",
  "ସମ୍ପୂର୍ଣ୍ଣତା ସମୀକ୍ଷା ପାଇଁ ପଠାନ୍ତୁ"
 ],
 "Food & delivery feedback": [
  "भोजन और डिलीवरी की प्रतिक्रिया",
  "ଭୋଜନ ଓ ଡେଲିଭରି ମତାମତ"
 ],
 "No customer ratings recorded yet.": [
  "अभी ग्राहक रेटिंग दर्ज नहीं है।",
  "ଏବେ କୌଣସି ଗ୍ରାହକ ରେଟିଂ ରେକର୍ଡ ହୋଇନାହିଁ।"
 ],
 "Trust in your kitchen": [
  "आपकी रसोई पर भरोसा",
  "ଆପଣଙ୍କ ରୋଷେଇଘରରେ ଭରସା"
 ],
 "Quality & evidence": [
  "गुणवत्ता और प्रमाण",
  "ଗୁଣବତ୍ତା ଓ ପ୍ରମାଣ"
 ]
});
Object.assign(uiTranslations,{
 "Schedule a saved dish for up to 7 days": [
  "पुराना पकवान 7 दिनों तक निर्धारित करें",
  "ସଞ୍ଚିତ ଖାଦ୍ୟକୁ ୭ ଦିନ ପର୍ଯ୍ୟନ୍ତ ଧାର୍ଯ୍ୟ କରନ୍ତୁ"
 ],
 "Reuse your saved meal and price. Each date gets its own stock. Existing bookings and stock are never overwritten.": [
  "सहेजे भोजन और कीमत का उपयोग करें। हर तारीख का अलग स्टॉक होगा। मौजूदा बुकिंग और स्टॉक नहीं बदलेंगे।",
  "ସଞ୍ଚିତ ଭୋଜନ ଓ ମୂଲ୍ୟ ବ୍ୟବହାର କରନ୍ତୁ। ପ୍ରତ୍ୟେକ ତାରିଖର ଅଲଗା ଷ୍ଟକ୍ ରହିବ। ଚାଲୁ ବୁକିଂ ଓ ଷ୍ଟକ୍ ବଦଳିବ ନାହିଁ।"
 ],
 "Loading saved dishes…": [
  "सहेजे पकवान लोड हो रहे हैं…",
  "ସଞ୍ଚିତ ଖାଦ୍ୟ ଲୋଡ୍ ହେଉଛି…"
 ],
 "No saved meal dishes yet. Add a meal below first. Homemade products stay in Food shop.": [
  "अभी कोई सहेजा पकवान नहीं है। पहले नीचे भोजन जोड़ें। घर के उत्पाद Food shop में रहेंगे।",
  "ଏବେ ସଞ୍ଚିତ ଭୋଜନ ନାହିଁ। ପ୍ରଥମେ ତଳେ ଭୋଜନ ଯୋଡ଼ନ୍ତୁ। ଘରୋଇ ଉତ୍ପାଦ ଖାଦ୍ୟ ଦୋକାନରେ ରହିବ।"
 ],
 "Saved meal": [
  "सहेजा भोजन",
  "ସଞ୍ଚିତ ଭୋଜନ"
 ],
 "Choose a saved dish": [
  "सहेजा पकवान चुनें",
  "ସଞ୍ଚିତ ଖାଦ୍ୟ ବାଛନ୍ତୁ"
 ],
 "One-time specials only; excluded from subscriptions.": [
  "केवल एक बार के विशेष भोजन; सदस्यता में नहीं।",
  "କେବଳ ଏକ ଥରର ବିଶେଷ ଭୋଜନ; ସବସ୍କ୍ରିପସନ୍‌ରେ ନୁହେଁ।"
 ],
 "Available for one-time meals and eligible subscriptions.": [
  "एक बार के भोजन और पात्र सदस्यता के लिए उपलब्ध।",
  "ଏକ ଥରର ଭୋଜନ ଓ ଯୋଗ୍ୟ ସବସ୍କ୍ରିପସନ୍ ପାଇଁ ଉପଲବ୍ଧ।"
 ],
 "Ingredients & allergens": [
  "सामग्री और एलर्जी",
  "ସାମଗ୍ରୀ ଓ ଆଲର୍ଜି"
 ],
 "Not recorded": [
  "दर्ज नहीं है",
  "ରେକର୍ଡ ହୋଇନାହିଁ"
 ],
 "Start date": [
  "शुरू की तारीख",
  "ଆରମ୍ଭ ତାରିଖ"
 ],
 "Number of days": [
  "दिनों की संख्या",
  "ଦିନ ସଂଖ୍ୟା"
 ],
 "Servings each day": [
  "हर दिन की मात्रा",
  "ପ୍ରତି ଦିନର ଭୋଜନ ପରିମାଣ"
 ],
 "Schedule selected days": [
  "चुने दिन निर्धारित करें",
  "ବଛା ଦିନଗୁଡ଼ିକ ଧାର୍ଯ୍ୟ କରନ୍ତୁ"
 ],
 "Saved dish scheduled and listed for the selected days.": [
  "सहेजा पकवान चुने दिनों के लिए सूचीबद्ध हो गया।",
  "ସଞ୍ଚିତ ଖାଦ୍ୟ ବଛା ଦିନଗୁଡ଼ିକ ପାଇଁ ତାଲିକାଭୁକ୍ତ ହେଲା।"
 ],
 "Saved dish scheduled as draft. Kitchen approval, accepting orders and a pickup pin are required.": [
  "पकवान ड्राफ्ट में निर्धारित है। रसोई स्वीकृति, ऑर्डर स्वीकार करना और पिकअप पिन ज़रूरी हैं।",
  "ଖାଦ୍ୟ ଡ୍ରାଫ୍ଟରେ ଧାର୍ଯ୍ୟ ହେଲା। ରୋଷେଇଘର ଅନୁମୋଦନ, ଅର୍ଡର୍ ଗ୍ରହଣ ଓ ପିକଅପ୍ ପିନ୍ ଦରକାର।"
 ],
 "This dish already has a slot on one of those dates. Your existing stock was not changed.": [
  "इस पकवान का किसी चुनी तारीख पर स्लॉट है। मौजूदा स्टॉक नहीं बदला।",
  "ବଛା ତାରିଖ ମଧ୍ୟରୁ ଗୋଟିଏରେ ଏହି ଖାଦ୍ୟ ଆଗରୁ ଅଛି। ଚାଲୁ ଷ୍ଟକ୍ ବଦଳାଯାଇନାହିଁ।"
 ],
 "Kitchen account approved": [
  "रसोई खाता स्वीकृत",
  "ରୋଷେଇଘର ଖାତା ଅନୁମୋଦିତ"
 ],
 "Customers within 25 km can order when delivery is available. Use your pickup code for handover; GPS is optional.": [
  "डिलीवरी उपलब्ध होने पर 25 किमी के ग्राहक ऑर्डर कर सकते हैं। पिकअप के लिए अपना कोड दें; GPS वैकल्पिक है।",
  "ଡେଲିଭରି ଉପଲବ୍ଧ ଥିଲେ ୨୫ କିମି ଭିତର ଗ୍ରାହକ ଅର୍ଡର୍ କରିପାରିବେ। ପିକଅପ୍ ପାଇଁ ନିଜ କୋଡ୍ ଦିଅନ୍ତୁ; GPS ଇଚ୍ଛାଧୀନ।"
 ]
});
Object.assign(uiTranslations,{
 "First serving date": [
  "पहली डिलीवरी की तारीख",
  "ପ୍ରଥମ ଡେଲିଭରି ତାରିଖ"
 ],
 "Servings per day": [
  "प्रतिदिन की मात्रा",
  "ପ୍ରତିଦିନର ଭୋଜନ ପରିମାଣ"
 ],
 "Schedule saved dish": [
  "सहेजा पकवान निर्धारित करें",
  "ସଞ୍ଚିତ ଖାଦ୍ୟ ଧାର୍ଯ୍ୟ କରନ୍ତୁ"
 ],
 "Scheduling…": [
  "निर्धारित हो रहा है…",
  "ଧାର୍ଯ୍ୟ ହେଉଛି…"
 ],
 "Check FSSAI & inspection status": [
  "FSSAI और निरीक्षण की स्थिति देखें",
  "FSSAI ଓ ଯାଞ୍ଚ ଅବସ୍ଥା ଦେଖନ୍ତୁ"
 ]
});
Object.assign(uiTranslations,{
 "Wallet credit is applied at checkout. Review any remaining balance before confirming.":["चेकआउट पर वॉलेट क्रेडिट लागू होता है। पुष्टि से पहले बची रकम जाँचें।","ଚେକଆଉଟ୍‌ରେ ୱାଲେଟ୍ କ୍ରେଡିଟ୍ ଲାଗୁ ହୁଏ। ପୁଷ୍ଟି ପୂର୍ବରୁ ବାକି ରାଶି ଯାଞ୍ଚ କରନ୍ତୁ।"]
});
Object.assign(uiTranslations,{
 "Your work, clearly valued": [
  "आपके काम का स्पष्ट मूल्य",
  "ଆପଣଙ୍କ କାମର ସ୍ପଷ୍ଟ ମୂଲ୍ୟ"
 ],
 "Kitchen income": [
  "रसोई की कमाई",
  "ରୋଷେଇଘର ରୋଜଗାର"
 ],
 "Delivery income": [
  "डिलीवरी की कमाई",
  "ଡେଲିଭରି ରୋଜଗାର"
 ],
 "Period": [
  "अवधि",
  "ଅବଧି"
 ],
 "Last": [
  "पिछले",
  "ଗତ"
 ],
 "Loading income…": [
  "कमाई लोड हो रही है…",
  "ରୋଜଗାର ଲୋଡ୍ ହେଉଛି…"
 ],
 "This month · recorded earnings": [
  "इस महीने · दर्ज कमाई",
  "ଏହି ମାସ · ରେକର୍ଡ ରୋଜଗାର"
 ],
 "Calendar month in India time": [
  "भारतीय समय के अनुसार महीना",
  "ଭାରତୀୟ ସମୟ ଅନୁସାରେ ମାସ"
 ],
 "This month · booked estimate": [
  "इस महीने · बुकिंग का अनुमान",
  "ଏହି ମାସ · ବୁକିଂ ଅନୁମାନ"
 ],
 "Completed and open booked work, before operating costs": [
  "पूरे और खुले बुक किए काम, संचालन खर्च से पहले",
  "ସମ୍ପୂର୍ଣ୍ଣ ଓ ଚାଲୁ ବୁକ୍ କାମ, ପରିଚାଳନା ଖର୍ଚ୍ଚ ପୂର୍ବରୁ"
 ],
 "Recorded earnings": [
  "दर्ज कमाई",
  "ରେକର୍ଡ ରୋଜଗାର"
 ],
 "Non-reversed ledger entries in this period": [
  "इस अवधि की बिना वापस की गई लेखा प्रविष्टियाँ",
  "ଏହି ଅବଧିର ଅପ୍ରତ୍ୟାହୃତ ଲେଖା ଏଣ୍ଟ୍ରି"
 ],
 "Available for payout": [
  "भुगतान के लिए उपलब्ध",
  "ପେଆଉଟ୍ ପାଇଁ ଉପଲବ୍ଧ"
 ],
 "All-time approved available ledger entries": [
  "अब तक की स्वीकृत उपलब्ध लेखा राशि",
  "ଏପର୍ଯ୍ୟନ୍ତ ଅନୁମୋଦିତ ଉପଲବ୍ଧ ଲେଖା ରାଶି"
 ],
 "Payouts recorded paid": [
  "भुगतान के रूप में दर्ज राशि",
  "ପରିଶୋଧ ଭାବେ ରେକର୍ଡ ରାଶି"
 ],
 "From payout records, not a bank balance": [
  "भुगतान रिकॉर्ड से, बैंक बैलेंस नहीं",
  "ପେଆଉଟ୍ ରେକର୍ଡରୁ, ବ୍ୟାଙ୍କ ବାଲାନ୍ସ ନୁହେଁ"
 ],
 "Expected from open work": [
  "खुले काम से अनुमानित",
  "ଚାଲୁ କାମରୁ ଅନୁମାନିତ"
 ],
 "Booked open meals": [
  "बुक किए खुले भोजन",
  "ବୁକ୍ ହୋଇଥିବା ଚାଲୁ ଭୋଜନ"
 ],
 "Your accepted open jobs": [
  "आपके स्वीकार किए खुले काम",
  "ଆପଣ ଗ୍ରହଣ କରିଥିବା ଚାଲୁ କାମ"
 ],
 "· estimate only": [
  "· केवल अनुमान",
  "· କେବଳ ଅନୁମାନ"
 ],
 "Estimated shares for delivered work in this period:": [
  "इस अवधि के पूरे काम का अनुमानित हिस्सा:",
  "ଏହି ଅବଧିର ସମ୍ପୂର୍ଣ୍ଣ କାମର ଅନୁମାନିତ ଅଂଶ:"
 ],
 ". Estimates are not paid balances.": [
  "। अनुमान भुगतान किया गया बैलेंस नहीं है।",
  "। ଅନୁମାନ ପରିଶୋଧିତ ବାଲାନ୍ସ ନୁହେଁ।"
 ],
 "Plan your potential earnings": [
  "संभावित कमाई की योजना बनाएँ",
  "ସମ୍ଭାବ୍ୟ ରୋଜଗାର ଯୋଜନା କରନ୍ତୁ"
 ],
 "Deliveries": [
  "डिलीवरी",
  "ଡେଲିଭରି"
 ],
 "Food price per meal · ₹": [
  "प्रति भोजन कीमत · ₹",
  "ପ୍ରତି ଭୋଜନ ମୂଲ୍ୟ · ₹"
 ],
 "Average straight-line km": [
  "औसत सीधी दूरी · किमी",
  "ହାରାହାରି ସିଧା ଦୂରତା · କିମି"
 ],
 "What-if calculation only. Jobs, demand, costs and final settlement are not guaranteed.": [
  "केवल संभावित गणना। काम, माँग, लागत और अंतिम भुगतान की गारंटी नहीं है।",
  "କେବଳ ସମ୍ଭାବ୍ୟ ଗଣନା। କାମ, ଚାହିଦା, ଖର୍ଚ୍ଚ ଓ ଶେଷ ପରିଶୋଧର ଗ୍ୟାରେଣ୍ଟି ନାହିଁ।"
 ],
 "Order estimates, ledger and payout history": [
  "ऑर्डर अनुमान, लेखा और भुगतान इतिहास",
  "ଅର୍ଡର୍ ଅନୁମାନ, ଲେଖା ଓ ପେଆଉଟ୍ ଇତିହାସ"
 ],
 "Latest order estimates": [
  "नए ऑर्डर का अनुमान",
  "ନୂଆ ଅର୍ଡର୍ ଅନୁମାନ"
 ],
 "Recorded earnings ledger": [
  "दर्ज कमाई का लेखा",
  "ରେକର୍ଡ ରୋଜଗାର ଲେଖା"
 ],
 "No earnings have been posted to your ledger yet.": [
  "अभी आपके लेखे में कमाई दर्ज नहीं है।",
  "ଆପଣଙ୍କ ଲେଖାରେ ଏବେ ରୋଜଗାର ରେକର୍ଡ ହୋଇନାହିଁ।"
 ],
 "Payout records": [
  "भुगतान रिकॉर्ड",
  "ପେଆଉଟ୍ ରେକର୍ଡ"
 ],
 "No payout records yet. This screen does not send bank transfers.": [
  "अभी भुगतान रिकॉर्ड नहीं है। यह स्क्रीन बैंक में पैसे नहीं भेजती।",
  "ଏବେ ପେଆଉଟ୍ ରେକର୍ଡ ନାହିଁ। ଏହି ସ୍କ୍ରିନ୍ ବ୍ୟାଙ୍କକୁ ଟଙ୍କା ପଠାଏ ନାହିଁ।"
 ],
 "This month": [
  "इस महीने",
  "ଏହି ମାସ"
 ],
 "Estimate only": [
  "केवल अनुमान",
  "କେବଳ ଅନୁମାନ"
 ],
 "Recorded ledger": [
  "दर्ज लेखा",
  "ରେକର୍ଡ ଲେଖା"
 ],
 "View earnings & planning": [
  "कमाई और योजना देखें",
  "ରୋଜଗାର ଓ ଯୋଜନା ଦେଖନ୍ତୁ"
 ],
 "Pilot test credit · not cash": [
  "पायलट टेस्ट क्रेडिट · नकद नहीं",
  "ପାଇଲଟ୍ ଟେଷ୍ଟ କ୍ରେଡିଟ୍ · ନଗଦ ନୁହେଁ"
 ],
 "New updates": [
  "नए अपडेट",
  "ନୂଆ ଅପଡେଟ୍"
 ],
 "Earlier updates": [
  "पुराने अपडेट",
  "ପୁରୁଣା ଅପଡେଟ୍"
 ],
 "Explore orders": [
  "ऑर्डर देखें",
  "ଅର୍ଡର୍ ଦେଖନ୍ତୁ"
 ],
 "Unread updates from the last 24 hours. View active orders for the full status.": [
  "पिछले 24 घंटे के अपठित अपडेट। पूरी स्थिति के लिए सक्रिय ऑर्डर देखें।",
  "ଗତ ୨୪ ଘଣ୍ଟାର ଅପଠିତ ଅପଡେଟ୍। ସମ୍ପୂର୍ଣ୍ଣ ଅବସ୍ଥା ପାଇଁ ଚାଲୁ ଅର୍ଡର୍ ଦେଖନ୍ତୁ।"
 ],
 "Older and read updates stay here. No records have been removed.": [
  "पुराने और पढ़े अपडेट यहाँ हैं। कोई रिकॉर्ड हटाया नहीं गया है।",
  "ପୁରୁଣା ଓ ପଢ଼ା ଅପଡେଟ୍ ଏଠାରେ ଅଛି। କୌଣସି ରେକର୍ଡ ହଟାଯାଇନାହିଁ।"
 ],
 "Mark all updates as read": [
  "सभी अपडेट पढ़े हुए चिह्नित करें",
  "ସମସ୍ତ ଅପଡେଟ୍ ପଢ଼ା ଭାବେ ଚିହ୍ନିତ କରନ୍ତୁ"
 ],
 "You’re all caught up. New order updates will appear here.": [
  "सब अपडेट देख लिए। नए ऑर्डर अपडेट यहाँ दिखेंगे।",
  "ସବୁ ଅପଡେଟ୍ ଦେଖିସାରିଛନ୍ତି। ନୂଆ ଅର୍ଡର୍ ଅପଡେଟ୍ ଏଠାରେ ଦେଖାଯିବ।"
 ],
 "No earlier updates yet.": [
  "अभी पुराने अपडेट नहीं हैं।",
  "ଏବେ ପୁରୁଣା ଅପଡେଟ୍ ନାହିଁ।"
 ],
 "Scheduled & preparing deliveries": [
  "निर्धारित और तैयार हो रही डिलीवरी",
  "ଧାର୍ଯ୍ୟ ଓ ପ୍ରସ୍ତୁତି ଚାଲିଥିବା ଡେଲିଭରି"
 ],
 "Booked orders appear here before the kitchen marks them ready. Accept delivery becomes available when ready.": [
  "रसोई के तैयार चिह्नित करने से पहले बुक ऑर्डर यहाँ दिखते हैं। तैयार होने पर डिलीवरी स्वीकार कर सकते हैं।",
  "ରୋଷେଇଘର ପ୍ରସ୍ତୁତ ଚିହ୍ନିତ କରିବା ପୂର୍ବରୁ ବୁକ୍ ଅର୍ଡର୍ ଏଠାରେ ଦେଖାଯାଏ। ପ୍ରସ୍ତୁତ ହେଲେ ଡେଲିଭରି ଗ୍ରହଣ କରିପାରିବେ।"
 ],
 "No scheduled deliveries yet. Published menus become jobs only after a customer books.": [
  "अभी निर्धारित डिलीवरी नहीं है। ग्राहक के बुक करने पर ही मेन्यू डिलीवरी काम बनता है।",
  "ଏବେ ଧାର୍ଯ୍ୟ ଡେଲିଭରି ନାହିଁ। ଗ୍ରାହକ ବୁକ୍ କଲେ ହିଁ ମେନୁ ଡେଲିଭରି କାମ ହୁଏ।"
 ]
});
Object.assign(uiTranslations,{
 "Live summary":["ताज़ा सारांश","ସଦ୍ୟ ସାରାଂଶ"],
 "New meal order":["नया भोजन ऑर्डर","ନୂଆ ଭୋଜନ ଅର୍ଡର୍"],
 "Meal order placed":["भोजन ऑर्डर किया गया","ଭୋଜନ ଅର୍ଡର୍ ହେଲା"],
 "{reference} · {count} serving(s) of {meal}":["{reference} · {meal} की {count} मात्रा","{reference} · {meal}ର {count} ଜଣଙ୍କ ଭୋଜନ"],
 "Your order {reference} is saved. Follow it in Your orders & tracking.":["आपका ऑर्डर {reference} सहेजा गया। अपने ऑर्डर और ट्रैकिंग में देखें।","ଆପଣଙ୍କ ଅର୍ଡର୍ {reference} ସଞ୍ଚିତ ହେଲା। ନିଜ ଅର୍ଡର୍ ଓ ଟ୍ରାକିଂରେ ଦେଖନ୍ତୁ।"],
 "Product delivery request updated":["उत्पाद डिलीवरी अनुरोध बदला","ଉତ୍ପାଦ ଡେଲିଭରି ଅନୁରୋଧ ବଦଳିଲା"],
 "Product delivery time requested":["उत्पाद डिलीवरी समय का अनुरोध","ଉତ୍ପାଦ ଡେଲିଭରି ସମୟ ଅନୁରୋଧ"],
 "A product request needs your review in Marketplace.":["Marketplace में उत्पाद अनुरोध की समीक्षा करें।","ଖାଦ୍ୟ ଦୋକାନରେ ଉତ୍ପାଦ ଅନୁରୋଧ ସମୀକ୍ଷା କରନ୍ତୁ।"],
 "{product} · {count} unit(s). Review it in Mother Marketplace.":["{product} · {count} पैक। Mother Marketplace में समीक्षा करें।","{product} · {count} ପ୍ୟାକ୍। ମା’ଙ୍କ ଖାଦ୍ୟ ଦୋକାନରେ ସମୀକ୍ଷା କରନ୍ତୁ।"]
});
// Public navigation, account access and guided demo.
Object.assign(uiTranslations, {
  "Explore": ["देखें", "ଦେଖନ୍ତୁ"],
  "Account": ["खाता", "ଖାତା"],
  "Main navigation": ["मुख्य मेनू", "ମୁଖ୍ୟ ମେନୁ"],
  "Meal Plans": ["भोजन योजनाएँ", "ଭୋଜନ ଯୋଜନା"],
  "Egg curry lunch": ["दोपहर का भोजन · अंडा करी", "ମଧ୍ୟାହ୍ନ ଭୋଜନ · ଅଣ୍ଡା ତରକାରୀ"],
  "Dalma lunch": ["दोपहर का भोजन · डालमा", "ମଧ୍ୟାହ୍ନ ଭୋଜନ · ଡାଲମା"],
  "PMFME · Check current intake": ["PMFME · आवेदन की मौजूदा स्थिति देखें", "PMFME · ଏବେ ଆବେଦନ ଗ୍ରହଣ କରାଯାଉଛି କି ଦେଖନ୍ତୁ"],
  "Enter your Paustik mobile number. After verification, Paustik opens the customer, Mother Kitchen or delivery account saved to that number.": ["Paustik से जुड़ा अपना मोबाइल नंबर दर्ज करें। सत्यापन के बाद उस नंबर से जुड़ा ग्राहक, माँ की रसोई या डिलीवरी खाता खुलेगा।", "Paustik ସହ ଯୋଡ଼ା ମୋବାଇଲ୍ ନମ୍ବର ଦିଅନ୍ତୁ। ଯାଞ୍ଚ ପରେ ସେହି ନମ୍ବର ସହ ଯୋଡ଼ା ଗ୍ରାହକ, ମା’ଙ୍କ ରୋଷେଇଘର କିମ୍ବା ଡେଲିଭରି ଖାତା ଖୋଲିବ।"],
  "Use email and password": ["ईमेल और पासवर्ड इस्तेमाल करें", "ଇମେଲ୍ ଓ ପାସୱାର୍ଡ ବ୍ୟବହାର କରନ୍ତୁ"],
  "Use a mobile code": ["मोबाइल कोड इस्तेमाल करें", "ମୋବାଇଲ୍ କୋଡ୍ ବ୍ୟବହାର କରନ୍ତୁ"],
  "Use this number to sign in later.": ["आगे इसी नंबर से साइन इन करें।", "ପରେ ଏହି ନମ୍ବରରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।"],
  "Verify this mobile number": ["इस मोबाइल नंबर की पुष्टि करें", "ଏହି ମୋବାଇଲ୍ ନମ୍ବର ଯାଞ୍ଚ କରନ୍ତୁ"],
  "A WhatsApp code will be sent. Enter it here to verify your mobile number.": ["मोबाइल नंबर की पुष्टि के लिए WhatsApp पर भेजा गया कोड यहाँ दर्ज करें।", "ମୋବାଇଲ୍ ନମ୍ବର ଯାଞ୍ଚ ପାଇଁ WhatsApp ରେ ପଠାଯାଇଥିବା କୋଡ୍ ଏଠାରେ ଦିଅନ୍ତୁ।"],
  "An SMS code will be sent. Enter it here to verify your mobile number.": ["मोबाइल नंबर की पुष्टि के लिए SMS से भेजा गया कोड यहाँ दर्ज करें।", "ମୋବାଇଲ୍ ନମ୍ବର ଯାଞ୍ଚ ପାଇଁ SMS ରେ ପଠାଯାଇଥିବା କୋଡ୍ ଏଠାରେ ଦିଅନ୍ତୁ।"],
  "Verify your mobile number once to create your account and sign in. Your email and delivery address help complete your order profile.": ["खाता बनाने और साइन इन करने के लिए एक बार मोबाइल नंबर की पुष्टि करें। ईमेल और डिलीवरी पते से आपकी ऑर्डर प्रोफ़ाइल पूरी होती है।", "ଖାତା ଖୋଲି ସାଇନ୍ ଇନ୍ କରିବାକୁ ଥରେ ମୋବାଇଲ୍ ନମ୍ବର ଯାଞ୍ଚ କରନ୍ତୁ। ଇମେଲ୍ ଓ ଡେଲିଭରି ଠିକଣା ଦେଇ ଅର୍ଡର ପ୍ରୋଫାଇଲ୍ ପୂରଣ କରନ୍ତୁ।"],
  "Confirm your email after verifying your mobile number. Mother Kitchen and delivery accounts wait for Paustik approval.": ["मोबाइल नंबर के बाद ईमेल की पुष्टि करें। रसोई और डिलीवरी खातों के लिए Paustik की मंज़ूरी ज़रूरी है।", "ମୋବାଇଲ୍ ନମ୍ବର ପରେ ଇମେଲ୍ ଯାଞ୍ଚ କରନ୍ତୁ। ରୋଷେଇଘର ଓ ଡେଲିଭରି ଖାତା ପାଇଁ Paustik ର ଅନୁମୋଦନ ଆବଶ୍ୟକ।"],
  "Local test preview": ["स्थानीय परीक्षण", "ସ୍ଥାନୀୟ ପରୀକ୍ଷା"],
  "Email delivery is off on this server. Test accounts here are separate from the live website.": ["यहाँ ईमेल भेजना बंद है। परीक्षण खाते लाइव वेबसाइट से अलग हैं।", "ଏଠାରୁ ଇମେଲ୍ ପଠାଇବା ବନ୍ଦ ଅଛି। ପରୀକ୍ଷା ଖାତା ମୂଳ ୱେବସାଇଟ୍‌ରୁ ଅଲଗା।"],
  "Create a live account": ["लाइव खाता बनाएँ", "ମୂଳ ସାଇଟ୍‌ରେ ଖାତା ଖୋଲନ୍ତୁ"],
  "Reset a live password": ["लाइव खाते का पासवर्ड बदलें", "ମୂଳ ଖାତାର ପାସୱାର୍ଡ ବଦଳାନ୍ତୁ"],
  "Your Paustik account is here.": ["आपका Paustik खाता यहाँ है।", "ଆପଣଙ୍କ Paustik ଖାତା ଏଠାରେ ଅଛି।"],
  "Account recovery": ["खाता वापस पाएँ", "ଖାତା ଫେରି ପାଆନ୍ତୁ"],
  "Reset your password": ["पासवर्ड रीसेट करें", "ପାସୱାର୍ଡ ପୁଣି ସେଟ୍ କରନ୍ତୁ"],
  "Enter the email on your account. We’ll send a secure link that expires after one hour.": ["खाते से जुड़ा ईमेल दर्ज करें। हम एक सुरक्षित लिंक भेजेंगे जो एक घंटे तक मान्य होगा।", "ଖାତା ସହ ଯୋଡ଼ା ଇମେଲ୍ ଦିଅନ୍ତୁ। ଆମେ ଏକ ସୁରକ୍ଷିତ ଲିଙ୍କ୍ ପଠାଇବୁ ଯାହା ଏକ ଘଣ୍ଟା ଯାଏ ବୈଧ ରହିବ।"],
  "Email reset link": ["ईमेल पर रीसेट लिंक भेजें", "ଇମେଲ୍‌ରେ ରିସେଟ୍ ଲିଙ୍କ୍ ପଠାନ୍ତୁ"],
  "Back to password sign in": ["पासवर्ड से साइन इन पर लौटें", "ପାସୱାର୍ଡ ସାଇନ୍ ଇନ୍‌କୁ ଫେରନ୍ତୁ"],
  "If the account can receive email, a password reset link is on its way. Check spam too.": ["यदि खाता ईमेल पा सकता है तो रीसेट लिंक भेजा जा रहा है। स्पैम भी देखें।", "ଖାତାରେ ଇମେଲ୍ ମିଳିପାରୁଥିଲେ ରିସେଟ୍ ଲିଙ୍କ୍ ପଠାଯାଉଛି। ସ୍ପାମ୍ ମଧ୍ୟ ଦେଖନ୍ତୁ।"],
  "Choose a new password": ["नया पासवर्ड चुनें", "ନୂଆ ପାସୱାର୍ଡ ବାଛନ୍ତୁ"],
  "Use at least 8 characters, including uppercase, lowercase and a number.": ["कम से कम 8 अक्षर रखें जिनमें बड़े और छोटे अंग्रेज़ी अक्षर और एक अंक हों।", "ଅତି କମରେ ୮ଟି ଅକ୍ଷର ରଖନ୍ତୁ। ବଡ଼ ଓ ଛୋଟ ଇଂରାଜୀ ଅକ୍ଷର ଏବଂ ଏକ ଅଙ୍କ ଦିଅନ୍ତୁ।"],
  "Save new password": ["नया पासवर्ड सहेजें", "ନୂଆ ପାସୱାର୍ଡ ସଞ୍ଚୟ କରନ୍ତୁ"],
  "The passwords don’t match.": ["पासवर्ड मेल नहीं खाते।", "ପାସୱାର୍ଡ ମେଳ ଖାଉନାହିଁ।"],
  "This reset link is incomplete. Request a fresh link and try again.": ["रीसेट लिंक अधूरा है। नया लिंक माँगें और फिर प्रयास करें।", "ରିସେଟ୍ ଲିଙ୍କ୍ ଅସମ୍ପୂର୍ଣ୍ଣ। ନୂଆ ଲିଙ୍କ୍ ମାଗି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।"],
  "Password reset email is not connected yet. Configure the Paustik email sender, then request a new link.": ["पासवर्ड रीसेट ईमेल अभी चालू नहीं है। Paustik की ईमेल सेवा सेट करके नया लिंक माँगें।", "ପାସୱାର୍ଡ ରିସେଟ୍ ଇମେଲ୍ ଏବେ ଚାଲୁ ନାହିଁ। Paustik ଇମେଲ୍ ସେବା ସେଟ୍ କରି ନୂଆ ଲିଙ୍କ୍ ମାଗନ୍ତୁ।"],
  "A clear view of every moving part.": ["हर गतिविधि एक नज़र में।", "ସବୁ କାମ ଏକ ନଜରରେ।"],
  "Paustik operations": ["Paustik संचालन", "Paustik ପରିଚାଳନା"],
  "Enter your username or email and password.": ["अपना यूज़रनेम या ईमेल और पासवर्ड दर्ज करें।", "ନିଜର ୟୁଜରନେମ୍ କିମ୍ବା ଇମେଲ୍ ଏବଂ ପାସୱାର୍ଡ ଦିଅନ୍ତୁ।"],
  "Username or email": ["यूज़रनेम या ईमेल", "ୟୁଜରନେମ୍ କିମ୍ବା ଇମେଲ୍"],
  "Use at least 8 characters.": ["कम से कम 8 अक्षर रखें।", "ଅତି କମରେ ୮ଟି ଅକ୍ଷର ରଖନ୍ତୁ।"],
  "Authenticator or recovery code": ["ऑथेंटिकेटर या रिकवरी कोड", "ଅଥେଣ୍ଟିକେଟର୍ କିମ୍ବା ରିକଭରି କୋଡ୍"],
  "Authenticator or recovery code (if linked)": ["ऑथेंटिकेटर या रिकवरी कोड (यदि जुड़ा है)", "ଅଥେଣ୍ଟିକେଟର୍ କିମ୍ବା ରିକଭରି କୋଡ୍ (ଯଦି ଯୋଡ଼ା ଅଛି)"],
  "Your authenticator app creates a new six-digit code every 30 seconds. You can also enter an unused recovery code.": ["ऑथेंटिकेटर ऐप हर 30 सेकंड में छह अंकों का नया कोड बनाता है। आप बिना इस्तेमाल किया हुआ रिकवरी कोड भी दे सकते हैं।", "ଅଥେଣ୍ଟିକେଟର୍ ଆପ୍ ପ୍ରତି ୩୦ ସେକେଣ୍ଡରେ ନୂଆ ୬ ଅଙ୍କର କୋଡ୍ ଦିଏ। ଅବ୍ୟବହୃତ ରିକଭରି କୋଡ୍ ମଧ୍ୟ ଦେଇପାରିବେ।"],
  "Sign in as admin": ["प्रशासक के रूप में साइन इन करें", "ପ୍ରଶାସକ ଭାବେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ"],
  "Forgot admin password?": ["प्रशासक का पासवर्ड भूल गए?", "ପ୍ରଶାସକ ପାସୱାର୍ଡ ଭୁଲିଗଲେ କି?"],
  "First-time recovery?": ["पहली बार खाता वापस पा रहे हैं?", "ପ୍ରଥମ ଥର ଖାତା ଫେରି ପାଉଛନ୍ତି କି?"],
  "Create owner admin account": ["मालिक का प्रशासक खाता बनाएँ", "ମାଲିକଙ୍କ ପ୍ରଶାସକ ଖାତା ଖୋଲନ୍ତୁ"],
  "Back to customer and partner sign in": ["ग्राहक और पार्टनर साइन इन पर लौटें", "ଗ୍ରାହକ ଓ ସହଯୋଗୀ ସାଇନ୍ ଇନ୍‌କୁ ଫେରନ୍ତୁ"],
  "Separate demo profiles": ["अलग-अलग डेमो प्रोफ़ाइल", "ଅଲଗା ଡେମୋ ପ୍ରୋଫାଇଲ୍"],
  "Try Paustik without SMS.": ["बिना SMS के Paustik आज़माएँ।", "SMS ବିନା Paustik ଦେଖନ୍ତୁ।"],
  "Use a sample customer, mother or delivery profile. No phone number or email is needed.": ["ग्राहक, रसोई या डिलीवरी की डेमो प्रोफ़ाइल चुनें। फ़ोन नंबर या ईमेल ज़रूरी नहीं है।", "ଗ୍ରାହକ, ରୋଷେଇଘର କିମ୍ବା ଡେଲିଭରି ଡେମୋ ପ୍ରୋଫାଇଲ୍ ବାଛନ୍ତୁ। ଫୋନ୍ ନମ୍ବର କିମ୍ବା ଇମେଲ୍ ଦରକାର ନାହିଁ।"],
  "Demo sign-in": ["डेमो साइन इन", "ଡେମୋ ସାଇନ୍ ଇନ୍"],
  "TEST MODE · SAMPLE DATA ONLY": ["परीक्षण · केवल नमूना डेटा", "ପରୀକ୍ଷା · କେବଳ ନମୁନା ତଥ୍ୟ"],
  "Your demo is ready": ["आपका डेमो तैयार है", "ଆପଣଙ୍କ ଡେମୋ ପ୍ରସ୍ତୁତ"],
  "Choose your demo profile": ["डेमो प्रोफ़ाइल चुनें", "ଡେମୋ ପ୍ରୋଫାଇଲ୍ ବାଛନ୍ତୁ"],
  "This is a browser-only sign-in simulation. It does not verify identity or create a real account. Sample changes reset when you leave or reload; no real orders, payments or messages are created.": ["यह केवल ब्राउज़र में अभ्यास है। पहचान की पुष्टि या असली खाता नहीं बनता। बाहर निकलने या पेज फिर खोलने पर बदलाव मिट जाते हैं। कोई असली ऑर्डर, भुगतान या संदेश नहीं भेजा जाता।", "ଏହା କେବଳ ବ୍ରାଉଜର୍‌ରେ ଅଭ୍ୟାସ। ପରିଚୟ ଯାଞ୍ଚ ହୁଏନି କି ଅସଲ ଖାତା ଖୋଲେନି। ବାହାରିଲେ ବା ପୃଷ୍ଠା ପୁଣି ଖୋଲିଲେ ପରିବର୍ତ୍ତନ ହଟିଯାଏ। ଅସଲ ଅର୍ଡର, ଦେୟ ବା ସନ୍ଦେଶ ପଠାଯାଏନି।"],
  "Demo active": ["डेमो चालू है", "ଡେମୋ ଚାଲିଛି"],
  "Leave demo / change role": ["डेमो छोड़ें या भूमिका बदलें", "ଡେମୋ ଛାଡ଼ନ୍ତୁ ବା ଭୂମିକା ବଦଳାନ୍ତୁ"],
  "Demo profile": ["डेमो प्रोफ़ाइल", "ଡେମୋ ପ୍ରୋଫାଇଲ୍"],
  "Customer — sample meal discovery": ["ग्राहक — खाना खोजें", "ଗ୍ରାହକ — ଖାଦ୍ୟ ଖୋଜନ୍ତୁ"],
  "Mother — sample kitchen menu": ["माँ — रसोई का मेनू", "ମା’ — ରୋଷେଇଘର ମେନୁ"],
  "Delivery agent — sample delivery": ["डिलीवरी पार्टनर — डिलीवरी का अभ्यास", "ଡେଲିଭରି ସାଥୀ — ଡେଲିଭରି ଅଭ୍ୟାସ"],
  "Generate a new test code": ["नया परीक्षण कोड बनाएँ", "ନୂଆ ପରୀକ୍ଷା କୋଡ୍ ତିଆରି କରନ୍ତୁ"],
  "Show test code": ["परीक्षण कोड दिखाएँ", "ପରୀକ୍ଷା କୋଡ୍ ଦେଖାନ୍ତୁ"],
  "Your test code is": ["आपका परीक्षण कोड है", "ଆପଣଙ୍କ ପରୀକ୍ଷା କୋଡ୍"],
  ". Valid for 5 minutes. No SMS was sent.": ["। 5 मिनट तक मान्य। कोई SMS नहीं भेजा गया।", "। ୫ ମିନିଟ୍ ଯାଏ ବୈଧ। SMS ପଠାଯାଇନି।"],
  "Enter the test code": ["परीक्षण कोड दर्ज करें", "ପରୀକ୍ଷା କୋଡ୍ ଦିଅନ୍ତୁ"],
  "Open demo workspace →": ["डेमो खोलें →", "ଡେମୋ ଖୋଲନ୍ତୁ →"],
  "Real account sign in": ["असली खाते में साइन इन करें", "ଅସଲ ଖାତାରେ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ"],
  "Protected admin sign in": ["सुरक्षित प्रशासक साइन इन", "ସୁରକ୍ଷିତ ପ୍ରଶାସକ ସାଇନ୍ ଇନ୍"],
  "Admin accounts remain password and authenticator protected. Demo codes never provide access to existing accounts.": ["प्रशासक खाते पासवर्ड और ऑथेंटिकेटर से सुरक्षित हैं। डेमो कोड से असली खाते नहीं खुलते।", "ପ୍ରଶାସକ ଖାତା ପାସୱାର୍ଡ ଓ ଅଥେଣ୍ଟିକେଟର୍ ଦ୍ୱାରା ସୁରକ୍ଷିତ। ଡେମୋ କୋଡ୍‌ରେ ଅସଲ ଖାତା ଖୋଲେନି।"],
  "Go to website": ["वेबसाइट पर जाएँ", "ୱେବସାଇଟ୍‌କୁ ଯାଆନ୍ତୁ"],
  "What you can try": ["क्या आज़मा सकते हैं", "କ’ଣ କରି ଦେଖିପାରିବେ"],
  "Customer: sample meals, basket and wallet screens.": ["ग्राहक — भोजन, बास्केट और वॉलेट देखें।", "ଗ୍ରାହକ — ଭୋଜନ, ଝୁଡ଼ି ଓ ୱାଲେଟ୍ ଦେଖନ୍ତୁ।"],
  "Mother: add dishes to a sample menu and review sample earnings.": ["माँ — मेनू में व्यंजन जोड़ें और कमाई देखें।", "ମା’ — ମେନୁରେ ଖାଦ୍ୟ ଯୋଡ଼ନ୍ତୁ ଓ ଆୟ ଦେଖନ୍ତୁ।"],
  "Delivery agent: move a sample delivery through its stages.": ["डिलीवरी पार्टनर — डिलीवरी के चरण पूरे करें।", "ଡେଲିଭରି ସାଥୀ — ଡେଲିଭରିର ପର୍ଯ୍ୟାୟଗୁଡ଼ିକ ପୂରା କରନ୍ତୁ।"],
  "Live database, payment and messaging tests still require a real account.": ["लाइव डेटाबेस, भुगतान और संदेश जाँचने के लिए असली खाता चाहिए।", "ଲାଇଭ୍ ଡାଟାବେସ୍, ଦେୟ ଓ ସନ୍ଦେଶ ପରୀକ୍ଷା ପାଇଁ ଅସଲ ଖାତା ଦରକାର।"],
  "Choose Show test code first.": ["पहले परीक्षण कोड दिखाएँ चुनें।", "ପ୍ରଥମେ ପରୀକ୍ଷା କୋଡ୍ ଦେଖାନ୍ତୁ ବାଛନ୍ତୁ।"],
  "That test code expired. Generate a new code.": ["कोड की अवधि समाप्त हो गई। नया कोड बनाएँ।", "କୋଡ୍‌ର ସମୟ ସରିଗଲା। ନୂଆ କୋଡ୍ ତିଆରି କରନ୍ତୁ।"],
  "Too many attempts. Generate a new test code.": ["बहुत अधिक प्रयास हुए। नया परीक्षण कोड बनाएँ।", "ଅଧିକ ଥର ଚେଷ୍ଟା ହୋଇଛି। ନୂଆ ପରୀକ୍ଷା କୋଡ୍ ତିଆରି କରନ୍ତୁ।"],
  "Enter the six-digit test code shown above.": ["ऊपर दिखाया गया छह अंकों का परीक्षण कोड दर्ज करें।", "ଉପରେ ଦେଖାଯାଇଥିବା ୬ ଅଙ୍କର ପରୀକ୍ଷା କୋଡ୍ ଦିଅନ୍ତୁ।"],
  "The email or password is incorrect, or this account is unavailable.": ["ईमेल या पासवर्ड गलत है या खाता उपलब्ध नहीं है।", "ଇମେଲ୍ ବା ପାସୱାର୍ଡ ଭୁଲ୍ କିମ୍ବା ଖାତା ଉପଲବ୍ଧ ନାହିଁ।"],
  "Verify your mobile number before creating the account.": ["खाता बनाने से पहले मोबाइल नंबर की पुष्टि करें।", "ଖାତା ଖୋଲିବା ପୂର୍ବରୁ ମୋବାଇଲ୍ ନମ୍ବର ଯାଞ୍ଚ କରନ୍ତୁ।"],
  "Enter a valid phone number with your country code. Indian numbers can use 10 digits or +91.": ["देश कोड के साथ सही फ़ोन नंबर डालें। भारतीय नंबर 10 अंकों में या +91 के साथ लिखें।", "ଦେଶ କୋଡ୍ ସହ ସଠିକ୍ ଫୋନ୍ ନମ୍ବର ଦିଅନ୍ତୁ। ଭାରତୀୟ ନମ୍ବର ୧୦ ଅଙ୍କରେ ବା +91 ସହ ଦିଅନ୍ତୁ।"],
  "Sending…": ["भेजा जा रहा है…", "ପଠାଯାଉଛି…"],
  "Signing in…": ["साइन इन हो रहा है…", "ସାଇନ୍ ଇନ୍ ହେଉଛି…"],
} satisfies Record<string, [string, string]>);
const lower = Object.fromEntries(Object.entries(uiTranslations).map(([k,v]) => [k.toLowerCase(),v]));
const templateTranslations=Object.entries(uiTranslations).filter(([key])=>/\{\w+\}/.test(key)).map(([key,value])=>{
 const names:string[]=[];
 const pattern=key.trim().replace(/\s+/g," ").split(/(\{\w+\})/).map(part=>{const token=/^\{(\w+)\}$/.exec(part);if(token){names.push(token[1]);return "(.+?)";}return part.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}).join("");
 return {names,value,pattern:new RegExp("^"+pattern+"$","iu")};
});

Object.assign(uiTranslations, {"Coming soon":["जल्द आ रहा है","ଶୀଘ୍ର ଆସୁଛି"]});

Object.assign(uiTranslations, {
  "Send a tiffin to a home or school": [
    "घर या स्कूल में टिफ़िन भेजें",
    "ଘର କିମ୍ବା ସ୍କୁଲକୁ ଟିଫିନ୍ ପଠାନ୍ତୁ"
  ],
  "Voice search": [
    "बोलकर खोजें",
    "କହିକି ଖୋଜନ୍ତୁ"
  ],
  "Say a dish, kitchen or search term. Review the words in the search field. No order will be placed.": [
    "व्यंजन, रसोई या खोज शब्द बोलें। खोज बॉक्स में लिखे शब्द जाँचें। कोई ऑर्डर नहीं होगा।",
    "ଖାଦ୍ୟ, ରୋଷେଇଘର କିମ୍ବା ଖୋଜିବା ଶବ୍ଦ କୁହନ୍ତୁ। ଖୋଜା ବାକ୍ସରେ ଶବ୍ଦ ଯାଞ୍ଚ କରନ୍ତୁ। କୌଣସି ଅର୍ଡର ହେବ ନାହିଁ।"
  ],
  "Speech may be processed by your browser’s voice service or sent to Paustik’s transcription provider. Avoid personal details.": [
    "आपकी आवाज़ ब्राउज़र की वॉइस सेवा या पौष्टिक की लिप्यंतरण सेवा द्वारा संसाधित हो सकती है। निजी जानकारी न बोलें।",
    "ଆପଣଙ୍କ ସ୍ୱର ବ୍ରାଉଜରର ସ୍ୱର ସେବା କିମ୍ବା ପୌଷ୍ଟିକର ଲିପ୍ୟନ୍ତରଣ ସେବା ଦ୍ୱାରା ପ୍ରକ୍ରିୟାକରଣ ହୋଇପାରେ। ବ୍ୟକ୍ତିଗତ ସୂଚନା କୁହନ୍ତୁ ନାହିଁ।"
  ],
  "Start speaking": [
    "बोलना शुरू करें",
    "କହିବା ଆରମ୍ଭ କରନ୍ତୁ"
  ],
  "Opening microphone…": [
    "माइक्रोफ़ोन खुल रहा है…",
    "ମାଇକ୍ରୋଫୋନ୍ ଖୋଲୁଛି…"
  ],
  "Listening…": [
    "सुन रहे हैं…",
    "ଶୁଣୁଛି…"
  ],
  "Recording…": [
    "रिकॉर्ड हो रहा है…",
    "ରେକର୍ଡ ହେଉଛି…"
  ],
  "Transcribing…": [
    "लिखा जा रहा है…",
    "ଲେଖା ହେଉଛି…"
  ],
  "Stop & transcribe": [
    "रोकें और लिखें",
    "ବନ୍ଦ କରି ଲେଖନ୍ତୁ"
  ],
  "No speech detected. Try again or type instead.": [
    "आवाज़ नहीं मिली। फिर कोशिश करें या टाइप करें।",
    "ସ୍ୱର ମିଳିଲା ନାହିଁ। ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ କିମ୍ବା ଟାଇପ୍ କରନ୍ତୁ।"
  ],
  "Voice input is unavailable here. Use your keyboard microphone or type instead.": [
    "यहाँ आवाज़ से खोज उपलब्ध नहीं है। कीबोर्ड माइक्रोफ़ोन इस्तेमाल करें या टाइप करें।",
    "ଏଠାରେ ସ୍ୱର ଇନପୁଟ୍ ଉପଲବ୍ଧ ନାହିଁ। କୀବୋର୍ଡ ମାଇକ୍ କିମ୍ବା ଟାଇପ୍ ବ୍ୟବହାର କରନ୍ତୁ।"
  ]
});

Object.assign(uiTranslations, {
  "Order a single meal": ["एक बार का भोजन मँगाएँ", "ଗୋଟିଏ ଭୋଜନ ମଗାନ୍ତୁ"],
  "Good morning · Breakfast": ["सुप्रभात · नाश्ता", "ସୁପ୍ରଭାତ · ଜଳଖିଆ"],
  "Good afternoon · Lunch": ["शुभ दोपहर · दोपहर का भोजन", "ଶୁଭ ଅପରାହ୍ନ · ମଧ୍ୟାହ୍ନ ଭୋଜନ"],
  "Good evening · Dinner": ["शुभ संध्या · रात का भोजन", "ଶୁଭ ସନ୍ଧ୍ୟା · ରାତ୍ରି ଭୋଜନ"],
  "Good morning, {name}": ["सुप्रभात, {name}", "ସୁପ୍ରଭାତ, {name}"],
  "Good afternoon, {name}": ["शुभ दोपहर, {name}", "ଶୁଭ ଅପରାହ୍ନ, {name}"],
  "Good evening, {name}": ["शुभ संध्या, {name}", "ଶୁଭ ସନ୍ଧ୍ୟା, {name}"],
  "Explore nearby kitchens and healthy homemade food.": ["पास की रसोइयाँ और पौष्टिक घर का खाना देखें।", "ପାଖର ରୋଷେଇଘର ଓ ପୌଷ୍ଟିକ ଘରୋଇ ଖାଦ୍ୟ ଦେଖନ୍ତୁ।"],
  "Check delivery availability": ["डिलीवरी की उपलब्धता जाँचें", "ଡେଲିଭରି ଉପଲବ୍ଧତା ଯାଞ୍ଚ କରନ୍ତୁ"],
  "Healthy homemade food is coming soon to {city}": ["पौष्टिक घर का खाना जल्द ही {city} में", "ପୌଷ୍ଟିକ ଘରୋଇ ଖାଦ୍ୟ ଶୀଘ୍ର {city}ରେ"],
  "No nearby kitchen menus available for delivery right now.": ["अभी पास की किसी रसोई का मेन्यू डिलीवरी के लिए उपलब्ध नहीं है।", "ବର୍ତ୍ତମାନ ପାଖ ରୋଷେଇଘରର କୌଣସି ମେନୁ ଡେଲିଭରି ପାଇଁ ଉପଲବ୍ଧ ନାହିଁ।"],
  "Check another address": ["दूसरा पता जाँचें", "ଅନ୍ୟ ଠିକଣା ଯାଞ୍ଚ କରନ୍ତୁ"],
  "Choose {count} more to reach the 3-day minimum": ["3 दिनों के लिए {count} और भोजन चुनें", "୩ ଦିନ ପୂରଣ ପାଇଁ ଆଉ {count}ଟି ଭୋଜନ ବାଛନ୍ତୁ"],
  "{count} per day · ready to reserve": ["रोज़ {count} भोजन · बुकिंग के लिए तैयार", "ପ୍ରତିଦିନ {count}ଟି ଭୋଜନ · ବୁକିଂ ପାଇଁ ପ୍ରସ୍ତୁତ"],
  "Sample subscription": ["नमूना सदस्यता", "ନମୁନା ସଦସ୍ୟତା"],
  "Reserving your meals…": ["आपके भोजन बुक किए जा रहे हैं…", "ଆପଣଙ୍କ ଭୋଜନ ବୁକ୍ ହେଉଛି…"],
  "Accept ahead of time. Reminder window: {minutes} minutes before delivery.": ["पहले स्वीकार करें। रिमाइंडर डिलीवरी से {minutes} मिनट पहले शुरू होते हैं।", "ଆଗରୁ ଗ୍ରହଣ କରନ୍ତୁ। ଡେଲିଭରିର {minutes} ମିନିଟ୍ ପୂର୍ବରୁ ସ୍ମାରକ ଆରମ୍ଭ ହୁଏ।"],
  "Cash due at delivery": ["डिलीवरी पर नकद दें", "ଡେଲିଭରି ବେଳେ ନଗଦ ଦିଅନ୍ତୁ"],
  "Payment still due": ["भुगतान बाकी है", "ଦେୟ ବାକି ଅଛି"],
  "Meal delivery reminder": ["भोजन डिलीवरी का रिमाइंडर", "ଭୋଜନ ଡେଲିଭରି ସ୍ମାରକ"],
  "Upcoming meal preparation": ["आगामी भोजन की तैयारी", "ଆଗାମୀ ଭୋଜନ ପ୍ରସ୍ତୁତି"],
  "Go to the top": ["ऊपर जाएँ", "ଉପରକୁ ଯାଆନ୍ତୁ"],
  "Mark all as read": ["सभी को पढ़ा चिह्नित करें", "ସବୁକୁ ପଢ଼ା ହୋଇଛି ବୋଲି ଚିହ୍ନଟ କରନ୍ତୁ"],
  "Latest updates": ["ताज़ा अपडेट", "ସଦ୍ୟତମ ଅପଡେଟ୍"],
  "Notification view": ["सूचना सूची", "ବିଜ୍ଞପ୍ତି ତାଲିକା"],
  "{count} unread": ["{count} अपठित", "{count}ଟି ପଢ଼ା ହୋଇନାହିଁ"],
  "You’re all caught up.": ["सभी नई सूचनाएँ पढ़ ली गई हैं।", "ସବୁ ନୂଆ ବିଜ୍ଞପ୍ତି ପଢ଼ା ହୋଇଛି।"],
  "No updates yet.": ["अभी कोई अपडेट नहीं है।", "ଏବେ କୌଣସି ଅପଡେଟ୍ ନାହିଁ।"],
  "Your meal, {meal}, has been reserved.": ["आपका भोजन, {meal}, बुक हो गया है।", "ଆପଣଙ୍କ ଭୋଜନ, {meal}, ବୁକ୍ ହୋଇଛି।"],
  "Dish category": ["व्यंजन की श्रेणी", "ଭୋଜନ ବର୍ଗ"],
  "Fish or prawn meal": ["मछली या झींगा भोजन", "ମାଛ ବା ଚିଙ୍ଗୁଡ଼ି ଭୋଜନ"],
  "Breakfast starts at ₹50. Veg lunch and dinner start at ₹49 (₹69 suggested). Non-veg starts at ₹89.": ["नाश्ता ₹50 से, शाकाहारी दोपहर और रात का भोजन ₹49 से (सुझाव ₹69), और मांसाहारी भोजन ₹89 से।", "ଜଳଖିଆ ₹50ରୁ, ନିରାମିଷ ମଧ୍ୟାହ୍ନ ଓ ରାତ୍ରି ଭୋଜନ ₹49ରୁ (ପ୍ରସ୍ତାବିତ ₹69), ଏବଂ ଆମିଷ ଭୋଜନ ₹89ରୁ।"],
  "This meal starts at ₹{amount}.": ["यह भोजन ₹{amount} से शुरू होता है।", "ଏହି ଭୋଜନ ₹{amount}ରୁ ଆରମ୍ଭ।"],
  "Weekly payment · Test": ["साप्ताहिक भुगतान · परीक्षण", "ସାପ୍ତାହିକ ଦେୟ · ପରୀକ୍ଷା"],
  "Pay weekly balance · Test": ["साप्ताहिक बकाया चुकाएँ · परीक्षण", "ସପ୍ତାହର ବାକି ଦେୟ ପୈଠ କରନ୍ତୁ · ପରୀକ୍ଷା"],
  "Cash on delivery is collected separately at each delivery when selected at reservation.": ["बुकिंग के समय नकद विकल्प चुनने पर हर डिलीवरी का भुगतान अलग होता है।", "ବୁକିଂ ବେଳେ ନଗଦ ବାଛିଲେ ପ୍ରତି ଡେଲିଭରି ପାଇଁ ଦେୟ ଅଲଗା ହୁଏ।"],
  "No single meals available for this address right now.": ["इस पते पर अभी एक बार का भोजन उपलब्ध नहीं है।", "ଏହି ଠିକଣାରେ ବର୍ତ୍ତମାନ ଗୋଟିଏ ଥର ପାଇଁ ଭୋଜନ ଉପଲବ୍ଧ ନାହିଁ।"],
  "Subscribe to weekly menus": ["साप्ताहिक मेन्यू की सदस्यता लें", "ସାପ୍ତାହିକ ମେନୁର ସଦସ୍ୟତା ନିଅନ୍ତୁ"],
});

Object.assign(uiTranslations, {
  "New kitchens nearby": ["आसपास नई रसोइयाँ", "ନିକଟରେ ନୂଆ ରୋଷେଇଘର"],
  "One-day special · reserve servings for single orders": ["एक दिन का विशेष · एकल ऑर्डर के लिए हिस्से रखें", "ଗୋଟିଏ ଦିନର ବିଶେଷ · ଏକକ ଅର୍ଡର ପାଇଁ ପରିବେଷଣ ସଂରକ୍ଷିତ କରନ୍ତୁ"],
});
