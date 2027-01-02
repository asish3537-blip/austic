import {journeyCopy} from "./journey-copy";
import type {UiLanguage} from "@/lib/ui-translations";
const labels:Record<string,readonly [string,string,string]> = {};
for(const key of ["Meal subscriptions","Explore subscriptions","Meal Plans","Explore meal subscriptions"])
 labels[key]=["Meal Plans","भोजन प्लान","ଭୋଜନ ପ୍ଲାନ୍"];
for(const key of ["One-time meals","One-time meal","Order a Meal","Explore one-time meals"])
 labels[key]=["Order a Meal","एक बार भोजन मँगाएँ","ଥରେ ଭୋଜନ ମଗାନ୍ତୁ"];
for(const key of ["Paustik Food Store","Homemade products","Homemade Products","Homemade Foods","Homemade foods"])
 labels[key]=["Paustik Food Store","पौष्टिक फूड स्टोर","ପୌଷ୍ଟିକ ଫୁଡ୍ ଷ୍ଟୋର୍"];
Object.assign(labels,{
 "Active":["Active","चालू","ସକ୍ରିୟ"],
 "Assigned":["Assigned","सौंपी गई","ଦାୟିତ୍ୱ ମିଳିଛି"],
 "All":["All","सभी","ସବୁ"],
 "Paid":["Paid","भुगतान हुआ","ପୈଠ ହୋଇଛି"],
 "Mixed payment status":["Mixed payment status","अलग-अलग भुगतान स्थिति","ଭିନ୍ନ ଦେୟ ସ୍ଥିତି"],
 "Mixed":["Mixed","मिश्रित","ମିଶ୍ରିତ"],
 "{count} scheduled deliveries":["{count} scheduled deliveries","{count} निर्धारित डिलीवरी","{count} ନିର୍ଦ୍ଧାରିତ ଡେଲିଭରି"],
 "Unpaid":["Unpaid","बकाया","ବାକି"],
 "Delivered":["Delivered","पहुँचाया गया","ପହଞ୍ଚିଛି"],
 "Cancelled":["Cancelled","रद्द","ବାତିଲ"],
 "Failed":["Failed","विफल","ବିଫଳ"],
 "Processing":["Processing","जाँच जारी","ଯାଞ୍ଚ ଚାଲିଛି"],
 "Check payment":["Check payment","भुगतान जाँचें","ଦେୟ ଯାଞ୍ଚ କରନ୍ତୁ"],
 "Payment failed":["Payment failed","भुगतान विफल","ଦେୟ ବିଫଳ"],
 "Partially refunded":["Partially refunded","आंशिक वापसी","ଆଂଶିକ ଫେରସ୍ତ"],
 "Refunded":["Refunded","राशि वापस","ଫେରସ୍ତ ହୋଇଛି"],
 "No matching orders":["No matching orders","कोई मिलते हुए ऑर्डर नहीं","ଏପରି ଅର୍ଡର ନାହିଁ"],
 "Details":["Details","विवरण","ବିବରଣୀ"],
 "Delivery history":["Delivery history","डिलीवरी इतिहास","ଡେଲିଭରି ଇତିହାସ"],
 "Payments & help":["Payments & help","भुगतान और सहायता","ଦେୟ ଓ ସହାୟତା"],
 "Order placed":["Order placed","ऑर्डर मिला","ଅର୍ଡର ମିଳିଛି"],
 "Out for delivery":["Out for delivery","डिलीवरी के लिए निकला","ଡେଲିଭରି ପାଇଁ ବାହାରିଛି"],
 "Assigned to mother":["Assigned to mother","किचन को सौंपा गया","ରୋଷେଇ ଘରକୁ ଦିଆଯାଇଛି"],
 "Delivery assigned":["Delivery assigned","डिलीवरी सौंपी गई","ଡେଲିଭରି ଦାୟିତ୍ୱ ଦିଆଯାଇଛି"],
 "Ready for pickup":["Ready for pickup","पिकअप के लिए तैयार","ପିକଅପ୍ ପାଇଁ ପ୍ରସ୍ତୁତ"],
 "Picked up":["Picked up","पिकअप हुआ","ପିକଅପ୍ ହୋଇଛି"],
 "Order for today":["Order for today","आज का भोजन","ଆଜିର ଭୋଜନ"],
 "Meal subscription":["Meal subscription","भोजन सदस्यता","ଭୋଜନ ସଦସ୍ୟତା"],
 "No single meals available today":["No single meals available today","आज एक बार का भोजन उपलब्ध नहीं है","ଆଜି ଏକକ ଭୋଜନ ଉପଲବ୍ଧ ନାହିଁ"],
 "Save notes":["Save notes","निर्देश सहेजें","ନିର୍ଦ୍ଦେଶ ସେଭ୍‌ କରନ୍ତୁ"],
 "No preference":["No preference","कोई प्राथमिकता नहीं","କୌଣସି ପସନ୍ଦ ନାହିଁ"],
 "Optional":["Optional","वैकल्पिक","ଇଚ୍ଛାଧୀନ"],

 "Verified by Paustik":["Verified by Paustik","पौष्टिक द्वारा सत्यापित","ପୌଷ୍ଟିକ ଦ୍ୱାରା ଯାଞ୍ଚିତ"],
 "Unverified photo":["Unverified photo","असत्यापित फ़ोटो","ଅଯାଞ୍ଚିତ ଫଟୋ"],
 "Photo match only":["Photo match only","केवल फ़ोटो मिलान","କେବଳ ଫଟୋ ମେଳ"],
 "Customer delivery photo":["Customer delivery photo","ग्राहक डिलीवरी फ़ोटो","ଗ୍ରାହକ ଡେଲିଭରି ଫଟୋ"],
 "Sender reference photo":["Sender reference photo","प्रेषक की संदर्भ फ़ोटो","ପ୍ରେରକଙ୍କ ସନ୍ଦର୍ଭ ଫଟୋ"],
 "Pickup photo not uploaded yet.":["Pickup photo not uploaded yet.","पिकअप फ़ोटो अभी अपलोड नहीं हुई।","ପିକଅପ୍ ଫଟୋ ଏଯାଏଁ ଅପଲୋଡ୍ ହୋଇନାହିଁ।"],
 "Drop-off photo not uploaded yet.":["Drop-off photo not uploaded yet.","ड्रॉप-ऑफ़ फ़ोटो अभी अपलोड नहीं हुई।","ଡ୍ରପ୍‌ଅଫ୍ ଫଟୋ ଏଯାଏଁ ଅପଲୋଡ୍ ହୋଇନାହିଁ।"],
 "Take a new pickup photo.":["Take a new pickup photo.","नई पिकअप फ़ोटो लें।","ଏକ ନୂଆ ପିକଅପ୍ ଫଟୋ ନିଅନ୍ତୁ।"],

 "Explore practice kitchens":["Explore practice kitchens","अभ्यास किचन देखें","ଅଭ୍ୟାସ ରୋଷେଇଘର ଦେଖନ୍ତୁ"],
 "See all practice kitchens":["See all practice kitchens","सभी अभ्यास किचन देखें","ସବୁ ଅଭ୍ୟାସ ରୋଷେଇଘର ଦେଖନ୍ତୁ"],
 "Meal description":["Meal description", "भोजन का विवरण", "ଭୋଜନ ବିବରଣୀ"],
 "Describe the food. Include ingredients or allergy information here if needed.":["Describe the food. Include ingredients or allergy information here if needed.", "भोजन का विवरण लिखें। ज़रूरत हो तो सामग्री या एलर्जी की जानकारी यहीं दें।", "ଭୋଜନ ବିବରଣୀ ଲେଖନ୍ତୁ। ଆବଶ୍ୟକ ହେଲେ ସାମଗ୍ରୀ ବା ଆଲର୍ଜି ସୂଚନା ଏଠି ଦିଅନ୍ତୁ।"],
 "Meal type":["Meal type", "भोजन का प्रकार", "ଭୋଜନ ପ୍ରକାର"],
 "Paneer meal":["Paneer meal", "पनीर भोजन", "ପନିର ଭୋଜନ"],
 "Cheese meal":["Paneer meal", "पनीर भोजन", "ପନିର ଭୋଜନ"],
 "Desi chicken meal":["Desi chicken meal", "देसी चिकन भोजन", "ଦେଶୀ କୁକୁଡ଼ା ଭୋଜନ"],
 "Mutton meal":["Mutton meal", "मटन भोजन", "ମଟନ୍ ଭୋଜନ"],
 "Mushroom meal":["Mushroom meal", "मशरूम भोजन", "ଛତୁ ଭୋଜନ"],
 "Set your price from the selected starting price. No pilot business price cap.":["Set your price from the selected starting price. No pilot business price cap.", "चुनी हुई शुरुआती कीमत से अपनी कीमत तय करें। पायलट में व्यावसायिक ऊपरी सीमा नहीं है।", "ବାଛିଥିବା ପ୍ରାରମ୍ଭିକ ମୂଲ୍ୟରୁ ନିଜ ମୂଲ୍ୟ ରଖନ୍ତୁ। ପାଇଲଟ୍‌ରେ ବ୍ୟବସାୟିକ ସର୍ବାଧିକ ମୂଲ୍ୟ ସୀମା ନାହିଁ।"],
 "One-day special · not part of a meal plan":["One-day special · not part of a meal plan", "एक दिन का विशेष भोजन · भोजन प्लान में नहीं", "ଗୋଟିଏ ଦିନର ବିଶେଷ ଭୋଜନ · ପ୍ଲାନ୍‌ରେ ନୁହେଁ"],
 "Timing or delivery problem?":["Timing or delivery problem?", "समय या डिलीवरी में समस्या?", "ସମୟ ବା ଡେଲିଭରି ସମସ୍ୟା?"],
 "Kitchen settings, approval & other tools":["Kitchen settings, approval & other tools", "किचन सेटिंग, स्वीकृति और अन्य विकल्प", "ରୋଷେଇଘର ସେଟିଂସ୍, ଅନୁମୋଦନ ଓ ଅନ୍ୟ ବିକଳ୍ପ"],
 "Save and publish is one step when your kitchen is approved and its pickup pin is saved.":["Save and publish is one step when your kitchen is approved and its pickup pin is saved.", "किचन स्वीकृत और पिकअप पिन सेव होने पर एक बार सेव करते ही मेन्यू प्रकाशित होगा।", "ରୋଷେଇଘର ଅନୁମୋଦିତ ଓ ପିକ୍‌ଅପ୍ ପିନ୍ ସେଭ୍ ଥିଲେ ସେଭ୍ କଲେ ମେନୁ ପ୍ରକାଶିତ ହେବ।"],
 "Publish saved drafts":["Publish saved drafts", "सेव किए ड्राफ़्ट प्रकाशित करें", "ସେଭ୍ ଡ୍ରାଫ୍ଟ ପ୍ରକାଶ କରନ୍ତୁ"],
 "Privacy Policy":["Privacy Policy", "गोपनीयता नीति", "ଗୋପନୀୟତା ନୀତି"],
 "Disclaimer: sample kitchens and Test orders are for practice only. No food is delivered for those orders. Real kitchen availability and delivery depend on local coverage. School tiffins require confirmed school reception.":["Disclaimer: sample kitchens and Test orders are for practice only. No food is delivered for those orders. Real kitchen availability and delivery depend on local coverage. School tiffins require confirmed school reception.", "अस्वीकरण: नमूना किचन और टेस्ट ऑर्डर केवल अभ्यास के लिए हैं; इनमें भोजन डिलीवरी नहीं होती। वास्तविक किचन और डिलीवरी स्थानीय उपलब्धता पर निर्भर हैं। स्कूल टिफिन के लिए स्कूल रिसेप्शन की पुष्टि ज़रूरी है।", "ଅସ୍ୱୀକରଣ: ନମୁନା ରୋଷେଇଘର ଓ ଟେଷ୍ଟ ଅର୍ଡର କେବଳ ଅଭ୍ୟାସ ପାଇଁ; ଏଥିରେ ଖାଦ୍ୟ ଡେଲିଭରି ହୁଏ ନାହିଁ। ପ୍ରକୃତ ରୋଷେଇଘର ଓ ଡେଲିଭରି ସ୍ଥାନୀୟ ଉପଲବ୍ଧତା ଉପରେ ନିର୍ଭର କରେ। ସ୍କୁଲ୍ ଟିଫିନ୍ ପାଇଁ ସ୍କୁଲ୍ ରିସେପ୍ସନ୍ ନିଶ୍ଚିତ ହେବା ଆବଶ୍ୟକ।"],
 "List your favourites. Receive orders. Prepare with care.":["List your favourites. Receive orders. Prepare with care.", "अपने उत्पाद सूचीबद्ध करें। ऑर्डर पाएँ। ध्यान से तैयार करें।", "ନିଜ ଖାଦ୍ୟ ତାଲିକାଭୁକ୍ତ କରନ୍ତୁ। ଅର୍ଡର ପାଆନ୍ତୁ। ଯତ୍ନରେ ପ୍ରସ୍ତୁତ କରନ୍ତୁ।"],
 "Choose quantity, review the delivery time and checkout total, then place your order. Delivery timing follows the published preparation time; no time agreement is needed. Ready batches must arrive before expiry. Contact support if plans change.":["Choose quantity, review the delivery time and checkout total, then place your order. Delivery timing follows the published preparation time; no time agreement is needed. Ready batches must arrive before expiry. Contact support if plans change.", "मात्रा चुनें, डिलीवरी समय और कुल राशि देखें, फिर ऑर्डर करें। समय प्रकाशित तैयारी अवधि के अनुसार होगा; अलग समय समझौता ज़रूरी नहीं। तैयार बैच की एक्सपायरी से पहले डिलीवरी होगी। बदलाव हो तो सहायता से संपर्क करें।", "ପରିମାଣ ବାଛନ୍ତୁ, ଡେଲିଭରି ସମୟ ଓ ମୋଟ ରାଶି ଦେଖି ଅର୍ଡର କରନ୍ତୁ। ପ୍ରକାଶିତ ପ୍ରସ୍ତୁତି ସମୟ ଅନୁସାରେ ସମୟ ଧାର୍ଯ୍ୟ ହୁଏ; ଅଲଗା ଚୁକ୍ତି ଆବଶ୍ୟକ ନୁହେଁ। ପ୍ରସ୍ତୁତ ବ୍ୟାଚ୍ ମିଆଦ ପୂର୍ବରୁ ପହଞ୍ଚିବା ଆବଶ୍ୟକ। ବଦଳ ଥିଲେ ସହାୟତା ନିଅନ୍ତୁ।"],
 "Choose your quantity, then continue to checkout.":["Choose your quantity, then continue to checkout.", "मात्रा चुनें, फिर चेकआउट पर जाएँ।", "ପରିମାଣ ବାଛି ଚେକ୍‌ଆଉଟ୍‌କୁ ଯାଆନ୍ତୁ।"],
 "Ready for checkout":["Ready for checkout", "चेकआउट के लिए तैयार", "ଚେକ୍‌ଆଉଟ୍ ପାଇଁ ପ୍ରସ୍ତୁତ"],
 "Estimated delivery:":["Estimated delivery:", "अनुमानित डिलीवरी:", "ଆନୁମାନିକ ଡେଲିଭରି:"],
 "Continue to checkout":["Continue to checkout", "चेकआउट पर जाएँ", "ଚେକ୍‌ଆଉଟ୍‌କୁ ଯାଆନ୍ତୁ"],
 "Place product order":["Place product order", "उत्पाद का ऑर्डर करें", "ଉତ୍ପାଦ ଅର୍ଡର କରନ୍ତୁ"],
 "Order activity":["Order activity", "ऑर्डर गतिविधि", "ଅର୍ଡର କାର୍ଯ୍ୟ"],
 "Review your delivery time and total, then place the order. No time agreement is required and no payment has been taken.":["Review your delivery time and total, then place the order. No time agreement is required and no payment has been taken.", "डिलीवरी समय और कुल राशि देखकर ऑर्डर करें। समय पर अलग सहमति ज़रूरी नहीं और अभी भुगतान नहीं लिया गया है।", "ଡେଲିଭରି ସମୟ ଓ ମୋଟ ରାଶି ଦେଖି ଅର୍ଡର କରନ୍ତୁ। ଅଲଗା ସମୟ ଚୁକ୍ତି ଆବଶ୍ୟକ ନୁହେଁ ଓ ଏପର୍ଯ୍ୟନ୍ତ ଦେୟ ନିଆଯାଇନାହିଁ।"],
 "Product order placed. Complete any remaining payment and follow its updates in Purchases & tracking.":["Product order placed. Complete any remaining payment and follow its updates in Purchases & tracking.", "उत्पाद का ऑर्डर हो गया। बाकी भुगतान पूरा करें और खरीद व ट्रैकिंग में स्थिति देखें।", "ଉତ୍ପାଦ ଅର୍ଡର ହୋଇଛି। ବାକି ଦେୟ ପୂରା କରି କ୍ରୟ ଓ ଟ୍ରାକିଂରେ ସ୍ଥିତି ଦେଖନ୍ତୁ।"],
 "Pilot testing":["Pilot testing", "पायलट परीक्षण", "ପାଇଲଟ୍ ପରୀକ୍ଷା"],
 "Explore ten practice kitchens":["Explore ten practice kitchens", "दस अभ्यास किचन देखें", "ଦଶଟି ଅଭ୍ୟାସ ରୋଷେଇଘର ଦେଖନ୍ତୁ"],
 "Fictional kitchens for testing. Razorpay Test checkout only. No money taken and no food delivered. Real kitchen orders use their normal checkout.":["Fictional kitchens for testing. Razorpay Test checkout only. No money taken and no food delivered. Real kitchen orders use their normal checkout.", "परीक्षण के लिए काल्पनिक किचन। केवल Razorpay टेस्ट चेकआउट। न असली राशि ली जाएगी, न भोजन डिलीवर होगा। वास्तविक किचन ऑर्डर सामान्य चेकआउट से होंगे।", "ପରୀକ୍ଷା ପାଇଁ କଳ୍ପିତ ରୋଷେଇଘର। କେବଳ Razorpay ଟେଷ୍ଟ ଚେକ୍‌ଆଉଟ୍। ପ୍ରକୃତ ଟଙ୍କା ନିଆଯିବ ନାହିଁ କି ଭୋଜନ ଡେଲିଭରି ହେବ ନାହିଁ। ପ୍ରକୃତ ଅର୍ଡର ସାଧାରଣ ଚେକ୍‌ଆଉଟ୍‌ରେ ହୁଏ।"],
 "Sample · Test checkout":["Sample · Test checkout", "नमूना · टेस्ट चेकआउट", "ନମୁନା · ଟେଷ୍ଟ ଚେକ୍‌ଆଉଟ୍"],
 "Practice kitchen":["Practice kitchen", "अभ्यास किचन", "ଅଭ୍ୟାସ ରୋଷେଇଘର"],
 "Illustrative menu":["Illustrative menu", "उदाहरण मेन्यू", "ନମୁନା ମେନୁ"],
 "Try sample menu":["Try sample menu", "नमूना मेन्यू आज़माएँ", "ନମୁନା ମେନୁ ଦେଖନ୍ତୁ"],
 "These are examples, not verified businesses, reviews or food offers. Actual kitchens are listed separately.":["These are examples, not verified businesses, reviews or food offers. Actual kitchens are listed separately.", "ये उदाहरण हैं; सत्यापित व्यवसाय, समीक्षाएँ या भोजन के प्रस्ताव नहीं हैं। वास्तविक किचन अलग सूची में हैं।", "ଏଗୁଡ଼ିକ ଉଦାହରଣ; ଯାଞ୍ଚିତ ବ୍ୟବସାୟ, ମତାମତ ବା ଖାଦ୍ୟ ଅଫର୍ ନୁହେଁ। ପ୍ରକୃତ ରୋଷେଇଘର ଅଲଗା ତାଲିକାରେ ଅଛି।"],
 "1. Meal and price":["1. Meal and price", "1. भोजन और कीमत", "୧. ଭୋଜନ ଓ ମୂଲ୍ୟ"],
 "2. Date and servings":["2. Date and servings", "2. तारीख और भोजन संख्या", "୨. ତାରିଖ ଓ ଭୋଜନ ସଂଖ୍ୟା"],
 "3. Save your menu":["3. Save your menu", "3. मेन्यू सेव करें", "୩. ମେନୁ ସେଭ୍ କରନ୍ତୁ"],
 "Description, ingredients & allergens":["Description, ingredients & allergens", "विवरण, सामग्री और एलर्जी", "ବିବରଣୀ, ସାମଗ୍ରୀ ଓ ଆଲର୍ଜି"],
 "Save and publish meal":["Save and publish meal", "भोजन सेव करके प्रकाशित करें", "ଭୋଜନ ସେଭ୍ କରି ପ୍ରକାଶ କରନ୍ତୁ"],
 "Save draft":["Save draft", "ड्राफ़्ट सेव करें", "ଡ୍ରାଫ୍ଟ ସେଭ୍ କରନ୍ତୁ"],
 "Show selected day":["Show selected day", "चुना हुआ दिन दिखाएँ", "ବାଛିଥିବା ଦିନ ଦେଖାନ୍ତୁ"],
 "Show all scheduled dates":["Show all scheduled dates", "सभी निर्धारित तारीखें दिखाएँ", "ସବୁ ନିର୍ଦ୍ଧାରିତ ତାରିଖ ଦେଖାନ୍ତୁ"],
 "Dish details apply to its scheduled dates. Servings and time apply to this date.":["Dish details apply to its scheduled dates. Servings and time apply to this date.", "व्यंजन का विवरण उसकी निर्धारित तारीखों पर लागू होगा। भोजन संख्या और समय इसी तारीख के लिए हैं।", "ଭୋଜନ ବିବରଣୀ ତାହାର ନିର୍ଦ୍ଧାରିତ ଦିନରେ ଲାଗୁ ହୁଏ। ସଂଖ୍ୟା ଓ ସମୟ ଏହି ଦିନ ପାଇଁ।"],
 "Start a food business from home.":["Start a food business from home.","घर से अपना भोजन व्यवसाय शुरू करें।","ଘରୁ ନିଜ ଖାଦ୍ୟ ବ୍ୟବସାୟ ଆରମ୍ଭ କରନ୍ତୁ।"],
 "Cook from home, set your availability and reach nearby customers. Turn your cooking skills into an income opportunity with Paustik.":["Cook from home, set your availability and reach nearby customers. Turn your cooking skills into an income opportunity with Paustik.","घर से खाना बनाएँ, अपनी उपलब्धता तय करें और आसपास के ग्राहकों तक पहुँचें। Paustik के साथ अपने हुनर को कमाई के अवसर में बदलें।","ଘରେ ରୋଷେଇ କରନ୍ତୁ, ନିଜ ସମୟ ଧାର୍ଯ୍ୟ କରନ୍ତୁ ଏବଂ ନିକଟସ୍ଥ ଗ୍ରାହକଙ୍କ ପାଖରେ ପହଞ୍ଚନ୍ତୁ। Paustik ସହ ନିଜ ରୋଷେଇ ଦକ୍ଷତାକୁ ଆୟର ସୁଯୋଗରେ ପରିଣତ କରନ୍ତୁ।"],
 "Coming soon · Android download available now":["Coming soon · Android download available now","जल्द आ रहा है · Android डाउनलोड अभी उपलब्ध है","ଶୀଘ୍ର ଆସୁଛି · Android ଡାଉନଲୋଡ୍ ଏବେ ଉପଲବ୍ଧ"],
 "Sign in to continue with your Paustik account.":["Sign in to continue with your Paustik account.","अपने Paustik खाते के साथ आगे बढ़ने के लिए साइन इन करें।","ନିଜ Paustik ଆକାଉଣ୍ଟ ସହ ଆଗକୁ ବଢ଼ିବାକୁ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।"],
 "Enter your password":["Enter your password","अपना पासवर्ड डालें","ନିଜ ପାସୱାର୍ଡ ଦିଅନ୍ତୁ"],
 "Show":["Show","दिखाएँ","ଦେଖାନ୍ତୁ"],
 "Hide":["Hide","छिपाएँ","ଲୁଚାନ୍ତୁ"],
 "This account has pilot test credit or test payments. Contact support for wallet review before live checkout.":["This account has pilot test credit or test payments. Contact support for wallet review before live checkout.","इस खाते में पायलट टेस्ट क्रेडिट या टेस्ट भुगतान हैं। लाइव चेकआउट से पहले वॉलेट समीक्षा के लिए सहायता से संपर्क करें।","ଏହି ଆକାଉଣ୍ଟରେ ପାଇଲଟ୍ ଟେଷ୍ଟ କ୍ରେଡିଟ୍ କିମ୍ବା ଟେଷ୍ଟ ଦେୟ ଅଛି। ଲାଇଭ୍ ଚେକ୍‌ଆଉଟ୍ ପୂର୍ବରୁ ୱାଲେଟ୍ ସମୀକ୍ଷା ପାଇଁ ସହାୟତା ସହ ଯୋଗାଯୋଗ କରନ୍ତୁ।"],
 "Payment is still pending. Start preparation after payment confirmation.":["Payment is still pending. Start preparation after payment confirmation.","भुगतान अभी बाकी है। पुष्टि होने के बाद तैयारी शुरू करें।","ଦେୟ ଏବେ ବକେୟା ଅଛି। ଦେୟ ନିଶ୍ଚିତ ହେବା ପରେ ପ୍ରସ୍ତୁତି ଆରମ୍ଭ କରନ୍ତୁ।"],
 "This checkout belongs to the previous payment setup. Contact support before starting a new payment.":["This checkout belongs to the previous payment setup. Contact support before starting a new payment.","यह चेकआउट पुराने भुगतान सेटअप का है। नया भुगतान शुरू करने से पहले सहायता से संपर्क करें।","ଏହି ଚେକ୍‌ଆଉଟ୍ ପୂର୍ବ ଦେୟ ସେଟଅପ୍‌ର। ନୂଆ ଦେୟ ଆରମ୍ଭ ପୂର୍ବରୁ ସହାୟତା ସହ ଯୋଗାଯୋଗ କରନ୍ତୁ।"],
 "Privacy notice":["Privacy notice","गोपनीयता सूचना","ଗୋପନୀୟତା ସୂଚନା"],
 "Community partners":["Community partners","सामुदायिक पार्टनर","ସମୁଦାୟ ପାର୍ଟନର"],
 "Download Android app":["Download Android app","Android ऐप डाउनलोड करें","Android ଆପ୍ ଡାଉନଲୋଡ୍ କରନ୍ତୁ"],
 "Download Android app · v1.4.1":["Download Android app · v1.4.1","Android ऐप डाउनलोड करें · v1.4.1","Android ଆପ୍ ଡାଉନଲୋଡ୍ କରନ୍ତୁ · v1.4.1"],
 "Common questions":["Common questions","आम सवाल","ସାଧାରଣ ପ୍ରଶ୍ନ"],
 "Support local mothers. Enjoy home-style meals nearby.":["Support local mothers. Enjoy home-style meals nearby.","स्थानीय माताओं का साथ दें। पास में घर जैसा खाना पाएँ।","ସ୍ଥାନୀୟ ମା’ମାନଙ୍କୁ ସହଯୋଗ କରନ୍ତୁ। ପାଖରେ ଘରୋଇ ଭୋଜନ ପାଆନ୍ତୁ।"],
 "Android v1.4.1 · Android 7 or newer.":["Android v1.4.1 · Android 7 or newer.","Android v1.4.1 · Android 7 या नया संस्करण।","Android v1.4.1 · Android 7 କିମ୍ବା ନୂଆ ସଂସ୍କରଣ।"],
 "Join Paustik":["Join Paustik","Paustik से जुड़ें","Paustik ରେ ଯୋଗ ଦିଅନ୍ତୁ"],
 "Disclaimers & information":["Disclaimers & information","अस्वीकरण और जानकारी","ଅସ୍ୱୀକରଣ ଓ ସୂଚନା"],
 "Welcome to Paustik":["Welcome to Paustik","Paustik में आपका स्वागत है","Paustik କୁ ସ୍ୱାଗତ"],
 "Continue browsing":["Continue browsing","अभी वेबसाइट देखें","ଏବେ ୱେବସାଇଟ୍ ଦେଖନ୍ତୁ"],
 "Partner accounts require Paustik approval.":["Partner accounts require Paustik approval.","पार्टनर खातों के लिए Paustik की मंजूरी चाहिए।","ପାର୍ଟନର ଆକାଉଣ୍ଟ ପାଇଁ Paustik ଅନୁମୋଦନ ଆବଶ୍ୟକ।"],
 "Create a Customer account":["Create a Customer account","ग्राहक खाता बनाएँ","ଗ୍ରାହକ ଆକାଉଣ୍ଟ ଖୋଲନ୍ତୁ"]
});
Object.assign(labels,{
 "Your Mother Kitchen":["Your Mother Kitchen","आपका मदर किचन","ଆପଣଙ୍କ ମା’ ରୋଷେଇଘର"],
 "Your cooking. Your own little business.":["Your cooking. Your own little business.","आपका खाना। आपका अपना कारोबार।","ଆପଣଙ୍କ ରୋଷେଇ। ଆପଣଙ୍କ ନିଜ ବ୍ୟବସାୟ।"],
 "Share the food you love making with customers nearby.":["Share the food you love making with customers nearby.","अपनी पसंद का खाना बनाकर आसपास के ग्राहकों तक पहुँचाएँ।","ନିଜ ପସନ୍ଦର ଖାଦ୍ୟ ତିଆରି କରି ପାଖରେ ଥିବା ଗ୍ରାହକଙ୍କୁ ଦିଅନ୍ତୁ।"],
 "Something special, whenever you can.":["Something special, whenever you can.","जब समय मिले, कुछ खास बनाएँ।","ସମୟ ମିଳିଲେ କିଛି ବିଶେଷ ରାନ୍ଧନ୍ତୁ।"],
 "List a one-day special on the days you choose to cook.":["List a one-day special on the days you choose to cook.","जिस दिन खाना बनाना चाहें, उस दिन का विशेष भोजन जोड़ें।","ଯେଉଁ ଦିନ ରାନ୍ଧିବାକୁ ଚାହାନ୍ତି, ସେହି ଦିନ ପାଇଁ ବିଶେଷ ଭୋଜନ ଯୋଡ଼ନ୍ତୁ।"],
 "Turn your sattu, sweets and pickles into a homemade food shop.":["Turn your sattu, sweets and pickles into a homemade food shop.","सत्तू, मिठाई और अचार के लिए अपनी घर की दुकान खोलें।","ଛତୁଆ, ମିଠା ଓ ଆଚାରର ନିଜ ଘରୋଇ ଦୋକାନ ଖୋଲନ୍ତୁ।"],
 "One-day special":["One-day special","एक दिन का विशेष भोजन","ଗୋଟିଏ ଦିନର ବିଶେଷ ଭୋଜନ"],
 "Everyday cooking":["Everyday cooking","रोज़ का खाना","ନିତିଦିନର ରୋଷେଇ"],
 "Cook when it suits you":["Cook when it suits you","अपने समय पर खाना बनाएँ","ନିଜ ସୁବିଧାରେ ରାନ୍ଧନ୍ତୁ"],
 "Sattu, sweets & pickles":["Sattu, sweets & pickles","सत्तू, मिठाई और अचार","ଛତୁଆ, ମିଠା ଓ ଆଚାର"],
 "Add food to your kitchen":["Add food to your kitchen","अपने किचन में खाना जोड़ें","ନିଜ ରୋଷେଇଘରରେ ଖାଦ୍ୟ ଯୋଡ଼ନ୍ତୁ"],
 "Previous kitchen story":["Previous kitchen story","पिछली जानकारी","ପୂର୍ବ ସୂଚନା"],
 "Next kitchen story":["Next kitchen story","अगली जानकारी","ପରବର୍ତ୍ତୀ ସୂଚନା"],
 "Kitchen tools":["Kitchen tools","किचन विकल्प","ରୋଷେଇଘର ବିକଳ୍ପ"],
 "FSSAI document under review":["FSSAI document under review","FSSAI दस्तावेज़ की समीक्षा जारी है","FSSAI ଦସ୍ତାବିଜର ସମୀକ୍ଷା ଚାଲିଛି"],
 "Your certificate is uploaded. Check its review status or contact support.":["Your certificate is uploaded. Check its review status or contact support.","आपका प्रमाणपत्र अपलोड हो चुका है। समीक्षा की स्थिति देखें या सहायता लें।","ଆପଣଙ୍କ ପ୍ରମାଣପତ୍ର ଅପଲୋଡ୍ ହୋଇଛି। ସମୀକ୍ଷା ସ୍ଥିତି ଦେଖନ୍ତୁ ବା ସହାୟତା ନିଅନ୍ତୁ।"],
 "Start with your FSSAI registration":["Start with your FSSAI registration","FSSAI पंजीकरण से शुरुआत करें","FSSAI ପଞ୍ଜୀକରଣରୁ ଆରମ୍ଭ କରନ୍ତୁ"],
 "Need a food licence? Follow the Mother Kitchen guide, apply on FoSCoS and upload your certificate.":["Need a food licence? Follow the Mother Kitchen guide, apply on FoSCoS and upload your certificate.","फूड लाइसेंस चाहिए? मदर किचन गाइड देखें, FoSCoS पर आवेदन करें और प्रमाणपत्र अपलोड करें।","ଖାଦ୍ୟ ଲାଇସେନ୍ସ ଦରକାର? ମା’ ରୋଷେଇଘର ଗାଇଡ୍ ଦେଖନ୍ତୁ, FoSCoS ରେ ଆବେଦନ କରି ପ୍ରମାଣପତ୍ର ଅପଲୋଡ୍ କରନ୍ତୁ।"],
 "Upload your certificate":["Upload your certificate","प्रमाणपत्र अपलोड करें","ପ୍ରମାଣପତ୍ର ଅପଲୋଡ୍ କରନ୍ତୁ"],
 "Dismiss reminder":["Dismiss reminder","रिमाइंडर बंद करें","ସ୍ମରଣ ସୂଚନା ବନ୍ଦ କରନ୍ତୁ"],
 "You can add meals and products as drafts while we review your kitchen.":["You can add meals and products as drafts while we review your kitchen.","किचन की समीक्षा के दौरान भोजन और उत्पाद ड्राफ्ट में जोड़ सकते हैं।","ରୋଷେଇଘରର ସମୀକ୍ଷା ଚାଲିଥିବା ବେଳେ ଭୋଜନ ଓ ଉତ୍ପାଦ ଡ୍ରାଫ୍ଟ ଭାବେ ଯୋଡ଼ିପାରିବେ।"],
 "View application status":["View application status","आवेदन की स्थिति देखें","ଆବେଦନର ସ୍ଥିତି ଦେଖନ୍ତୁ"],
 "Download Android app":["Download Android app","Android ऐप डाउनलोड करें","Android ଆପ୍ ଡାଉନଲୋଡ୍ କରନ୍ତୁ"]
});
Object.assign(labels,{
 "Meal & handover photos":["Meal & handover photos","भोजन और हैंडओवर की तस्वीरें","ଭୋଜନ ଓ ହସ୍ତାନ୍ତର ଫଟୋ"],
 "Photo credits":["Photo credits","तस्वीरों का श्रेय","ଫଟୋ ଶ୍ରେୟ"],
 "1. Prepared meal":["1. Prepared meal","1. तैयार भोजन","୧. ପ୍ରସ୍ତୁତ ଭୋଜନ"],
 "2. Courier handover":["2. Courier handover","2. डिलीवरी साथी को हैंडओवर","୨. ଡେଲିଭରି ସାଥୀଙ୍କୁ ହସ୍ତାନ୍ତର"],
 "Add one photo after cooking and one when handing the packed meal to the courier. Show the food and packaging, without faces or address labels.":["Add one photo after cooking and one when handing the packed meal to the courier. Show the food and packaging, without faces or address labels.","खाना बनने के बाद एक फोटो और पैक किया खाना डिलीवरी साथी को देते समय दूसरी फोटो जोड़ें। केवल भोजन और पैकिंग दिखाएँ, चेहरे या पते नहीं।","ରାନ୍ଧିବା ପରେ ଗୋଟିଏ ଫଟୋ ଓ ପ୍ୟାକ୍ ଭୋଜନ ଡେଲିଭରି ସାଥୀଙ୍କୁ ଦେବା ବେଳେ ଆଉ ଗୋଟିଏ ଫଟୋ ଯୋଡ଼ନ୍ତୁ। ଖାଦ୍ୟ ଓ ପ୍ୟାକିଂ ଦେଖାନ୍ତୁ, ମୁହଁ ବା ଠିକଣା ନୁହେଁ।"],
 "Photos uploaded by your Mother Kitchen after cooking and at courier handover.":["Photos uploaded by your Mother Kitchen after cooking and at courier handover.","खाना बनने और डिलीवरी साथी को देने के समय आपके मदर किचन की तस्वीरें।","ରାନ୍ଧିବା ପରେ ଓ ଡେଲିଭରି ସାଥୀଙ୍କୁ ଦେବା ବେଳର ଆପଣଙ୍କ ମା’ ରୋଷେଇଘରର ଫଟୋ।"],
 "Take or upload photo":["Take or upload photo","फोटो लें या अपलोड करें","ଫଟୋ ଉଠାନ୍ତୁ ବା ଅପଲୋଡ୍ କରନ୍ତୁ"],
 "Replace photo":["Replace photo","फोटो बदलें","ଫଟୋ ବଦଳାନ୍ତୁ"],
 "Saving photo…":["Saving photo…","फोटो सेव हो रही है…","ଫଟୋ ସେଭ୍ ହେଉଛି…"],
 "Photo added":["Photo added","फोटो जुड़ गई","ଫଟୋ ଯୋଡ଼ାଗଲା"],
 "Photo not added yet.":["Photo not added yet.","अभी फोटो नहीं जोड़ी गई है।","ଏଯାଏ ଫଟୋ ଯୋଡ଼ାହୋଇନାହିଁ।"],
 "Loading photos…":["Loading photos…","तस्वीरें लोड हो रही हैं…","ଫଟୋ ଲୋଡ୍ ହେଉଛି…"],
 "Available after cooking starts.":["Available after cooking starts.","खाना बनाना शुरू करने के बाद उपलब्ध।","ରାନ୍ଧିବା ଆରମ୍ଭ ହେବା ପରେ ଉପଲବ୍ଧ।"],
 "Available when the meal is ready for pickup.":["Available when the meal is ready for pickup.","भोजन पिकअप के लिए तैयार होने पर उपलब्ध।","ଭୋଜନ ପିକ୍‌ଅପ୍ ପାଇଁ ପ୍ରସ୍ତୁତ ହେଲେ ଉପଲବ୍ଧ।"],
 "Order photo saved.":["Order photo saved.","ऑर्डर की फोटो सेव हो गई।","ଅର୍ଡର ଫଟୋ ସେଭ୍ ହୋଇଗଲା।"],
 "Choose a JPG, PNG or WebP under 5 MB.":["Choose a JPG, PNG or WebP under 5 MB.","5 MB से छोटी JPG, PNG या WebP चुनें।","5 MB ରୁ କମ୍ JPG, PNG ବା WebP ବାଛନ୍ତୁ।"],
 "Choose a smaller photo.":["Choose a smaller photo.","छोटी फोटो चुनें।","ଛୋଟ ଫଟୋ ବାଛନ୍ତୁ।"],
 "Photo upload is unavailable on this device.":["Photo upload is unavailable on this device.","इस डिवाइस पर फोटो अपलोड उपलब्ध नहीं है।","ଏହି ଡିଭାଇସ୍‌ରେ ଫଟୋ ଅପଲୋଡ୍ ଉପଲବ୍ଧ ନାହିଁ।"],
 "Add this photo at the preparation or courier-handover step.":["Add this photo at the preparation or courier-handover step.","भोजन तैयार करने या डिलीवरी साथी को देने के चरण में यह फोटो जोड़ें।","ଭୋଜନ ପ୍ରସ୍ତୁତି ବା ଡେଲିଭରି ସାଥୀଙ୍କୁ ଦେବା ପର୍ଯ୍ୟାୟରେ ଏହି ଫଟୋ ଯୋଡ଼ନ୍ତୁ।"],
 "ORDER_PREPARED":["Prepared meal","तैयार भोजन","ପ୍ରସ୍ତୁତ ଭୋଜନ"],
 "ORDER_HANDOVER":["Courier handover","डिलीवरी साथी को हैंडओवर","ଡେଲିଭରି ସାଥୀଙ୍କୁ ହସ୍ତାନ୍ତର"]
});
Object.assign(labels,{
 "Made by mothers. Shared with care. Supporting local kitchens, one meal at a time.":["Made by mothers. Shared with care. Supporting local kitchens, one meal at a time.","माताओं का बना खाना, प्यार के साथ। हर भोजन से स्थानीय किचन का साथ।","ମା’ଙ୍କ ହାତର ରୋଷେଇ, ଯତ୍ନରେ ପରିବେଷିତ। ପ୍ରତି ଭୋଜନରେ ସ୍ଥାନୀୟ ରୋଷେଇଘରକୁ ସହଯୋଗ।"],
 "Support":["Support","सहायता","ସହାୟତା"]
});
Object.assign(labels,{
  "Order a meal": [
    "Order a meal",
    "एक बार भोजन मँगाएँ",
    "ଥରେ ଭୋଜନ ମଗାନ୍ତୁ"
  ],
  "Meal plans": [
    "Meal plans",
    "भोजन प्लान",
    "ଭୋଜନ ପ୍ଲାନ୍"
  ],
  "Subscribe to a meal plan": [
    "Subscribe to a meal plan",
    "भोजन प्लान लें",
    "ଭୋଜନ ପ୍ଲାନ୍ ନିଅନ୍ତୁ"
  ],
  "Add a one-time meal": [
    "Add a one-time meal",
    "एक बार का भोजन जोड़ें",
    "ଥରକ ପାଇଁ ଭୋଜନ ଯୋଡ଼ନ୍ତୁ"
  ],
  "Create a meal plan": [
    "Create a meal plan",
    "भोजन प्लान बनाएँ",
    "ଭୋଜନ ପ୍ଲାନ୍ ତିଆରି କରନ୍ତୁ"
  ],
  "Add to cart": [
    "Add to cart",
    "कार्ट में जोड़ें",
    "କାର୍ଟରେ ଯୋଡ଼ନ୍ତୁ"
  ],
  "Cart": [
    "Cart",
    "कार्ट",
    "କାର୍ଟ"
  ],
  "Review item": [
    "Review item",
    "वस्तु देखें",
    "ସାମଗ୍ରୀ ଦେଖନ୍ତୁ"
  ],
  "Remove": [
    "Remove",
    "हटाएँ",
    "ହଟାନ୍ତୁ"
  ],
  "Email me Paustik offers": [
    "Email me Paustik offers",
    "मुझे Paustik के ऑफ़र ईमेल करें",
    "ମୋତେ Paustik ଅଫର୍ ଇମେଲ୍ କରନ୍ତୁ"
  ],
  "Dish details apply to its scheduled dates. Servings and time apply to this date.": [
    "Dish details apply to its scheduled dates. Servings and time apply to this date.",
    "व्यंजन का विवरण सभी तारीखों के लिए है। मात्रा और समय केवल इस तारीख के लिए हैं।",
    "ବ୍ୟଞ୍ଜନ ବିବରଣୀ ସବୁ ତାରିଖ ପାଇଁ। ପରିମାଣ ଓ ସମୟ କେବଳ ଏହି ତାରିଖ ପାଇଁ।"
  ]
});
Object.assign(labels,{
 "Earned since Monday":["Earned since Monday","सोमवार से कमाई","ସୋମବାରଠାରୁ ଆୟ"],
 "Paid since Monday":["Paid since Monday","सोमवार से भुगतान","ସୋମବାରଠାରୁ ପୈଠ"],
 "Platform fee":["Platform fee","प्लेटफ़ॉर्म शुल्क","ପ୍ଲାଟଫର୍ମ ଶୁଳ୍କ"]
});
Object.assign(labels,{
 "Single order":["Single order","एक बार का ऑर्डर","ଥରେ ଅର୍ଡର"],
 "Pricing & delivery fees":["Pricing & delivery fees","कीमत और डिलीवरी शुल्क","ମୂଲ୍ୟ ଓ ଡେଲିଭରି ଶୁଳ୍କ"],
 "Choose plan":["Choose plan","प्लान चुनें","ଯୋଜନା ବାଛନ୍ତୁ"],
 "Your cart":["Your cart","आपकी कार्ट","ଆପଣଙ୍କ କାର୍ଟ"],
 "Order your food":["Order your food","खाना ऑर्डर करें","ଖାଦ୍ୟ ଅର୍ଡର କରନ୍ତୁ"],
 "Order food":["Order food","खाना ऑर्डर करें","ଖାଦ୍ୟ ଅର୍ଡର କରନ୍ତୁ"],
 "Paustik Pantry":["Paustik Pantry","पौष्टिक पैंट्री","ପୌଷ୍ଟିକ ପ୍ୟାଣ୍ଟ୍ରି"],
 "Pickles, snacks & packaged foods":["Pickles, snacks & packaged foods","अचार, नाश्ते और पैक किए हुए खाद्य पदार्थ","ଆଚାର, ଜଳଖିଆ ଓ ପ୍ୟାକେଟ୍ ଖାଦ୍ୟ"],
 "7-day menu":["7-day menu","७ दिन का मेन्यू","୭ ଦିନର ମେନୁ"],
 "No menu published":["No menu published","मेन्यू उपलब्ध नहीं है","ମେନୁ ଉପଲବ୍ଧ ନାହିଁ"],
 "Not enough servings":["Not enough servings","पर्याप्त मात्रा नहीं है","ଯଥେଷ୍ଟ ପରିମାଣ ନାହିଁ"]
});
const daily=["Daily meals","रोज़ का खाना","ଦୈନିକ ଭୋଜନ"] as const;
const weekly=["Weekly meal plans","साप्ताहिक भोजन योजना","ସାପ୍ତାହିକ ଭୋଜନ ଯୋଜନା"] as const;
for(const name of ["Order food","Order your food","One-time meals","Order a Meal","Daily meals"]) labels[name]=daily;
for(const name of ["Meal plans","Meal Plans","Meal subscriptions","Weekly meal plans"]) labels[name]=weekly;
export function serviceLabel(text:string,language:UiLanguage){
 if(labels[text]===daily||labels[text]===weekly)return labels[text][language==="hi"?1:language==="or"?2:0];
if(labels[text]?.[0]==="Paustik Food Store")return labels[text][language==="hi"?1:language==="or"?2:0];if(language!=="en"&&Object.hasOwn(journeyCopy,text))return journeyCopy[text][language==="hi"?0:1];return labels[text]?.[language==="hi"?1:language==="or"?2:0];}
