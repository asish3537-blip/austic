const lines: Record<string, [string,string,string]> = {
 ORDER_PLACED:["your order has been placed.","आपका ऑर्डर मिल गया है।","ଆପଣଙ୍କ ଅର୍ଡର ମିଳିଛି।"],
 CONFIRMED:["your order has been accepted.","आपका ऑर्डर स्वीकार हो गया है।","ଆପଣଙ୍କ ଅର୍ଡର ଗ୍ରହଣ କରାଯାଇଛି।"],
 PREPARING:["the kitchen has started preparing your order.","आपका ऑर्डर तैयार हो रहा है।","ଆପଣଙ୍କ ଅର୍ଡର ପ୍ରସ୍ତୁତ ହେଉଛି।"],
 READY_FOR_PICKUP:["your order is ready for pickup.","आपका ऑर्डर पिकअप के लिए तैयार है।","ଆପଣଙ୍କ ଅର୍ଡର ପିକଅପ୍ ପାଇଁ ପ୍ରସ୍ତୁତ।"],
 DELIVERY_ASSIGNED:["a rider has accepted your delivery.","राइडर ने आपकी डिलीवरी स्वीकार कर ली है।","ଜଣେ ରାଇଡର ଆପଣଙ୍କ ଡେଲିଭରି ଗ୍ରହଣ କରିଛନ୍ତି।"],
 GOING_TO_PICKUP:["the rider is heading to the kitchen.","राइडर रसोई की ओर जा रहे हैं।","ରାଇଡର ରୋଷେଇଘରକୁ ଯାଉଛନ୍ତି।"],
 PICKED_UP:["your order has been picked up.","आपका ऑर्डर ले लिया गया है।","ରାଇଡର ଆପଣଙ୍କ ଅର୍ଡର ନେଇଛନ୍ତି।"],
 OUT_FOR_DELIVERY:["your order is on the way.","आपका ऑर्डर रास्ते में है।","ଆପଣଙ୍କ ଅର୍ଡର ଆସୁଛି।"],
 DELIVERED:["your order has been delivered.","आपका ऑर्डर पहुँच गया है।","ଆପଣଙ୍କ ଅର୍ଡର ପହଞ୍ଚିଛି।"],
 CANCELLED:["your order has been cancelled.","आपका ऑर्डर रद्द हो गया है।","ଆପଣଙ୍କ ଅର୍ଡର ବାତିଲ ହୋଇଛି।"],
 FAILED:["your order could not be completed.","आपका ऑर्डर पूरा नहीं हो सका।","ଆପଣଙ୍କ ଅର୍ଡର ସମ୍ପୂର୍ଣ୍ଣ ହୋଇପାରିଲା ନାହିଁ।"],
 MOTHER_CONFIRMED:["you’ve accepted the order.","आपने ऑर्डर स्वीकार कर लिया है।","ଆପଣ ଅର୍ଡର ଗ୍ରହଣ କରିଛନ୍ତି।"],
 MOTHER_PREPARING:["you’ve started preparing the order.","आपने ऑर्डर तैयार करना शुरू कर दिया है।","ଆପଣ ଅର୍ଡର ପ୍ରସ୍ତୁତ କରିବା ଆରମ୍ଭ କରିଛନ୍ତି।"],
 MOTHER_READY_FOR_PICKUP:["the order is ready for pickup.","ऑर्डर पिकअप के लिए तैयार है।","ଅର୍ଡର ପିକଅପ୍ ପାଇଁ ପ୍ରସ୍ତୁତ।"],
 MOTHER_CANCELLED:["you’ve cancelled the order.","आपने ऑर्डर रद्द कर दिया है।","ଆପଣ ଅର୍ଡର ବାତିଲ କରିଛନ୍ତି।"],
 ACCEPTED:["you’ve accepted the delivery.","आपने डिलीवरी स्वीकार कर ली है।","ଆପଣ ଡେଲିଭରି ଗ୍ରହଣ କରିଛନ୍ତି।"],
 RIDER_GOING_TO_PICKUP:["you’re on your way to pickup.","आप पिकअप के लिए निकल चुके हैं।","ଆପଣ ପିକଅପ୍ ପାଇଁ ବାହାରିଛନ୍ତି।"],
 RIDER_PICKED_UP:["you’ve collected the order.","आपने ऑर्डर ले लिया है।","ଆପଣ ଅର୍ଡର ନେଇଛନ୍ତି।"],
 RIDER_OUT_FOR_DELIVERY:["you’ve started the delivery.","आपने डिलीवरी शुरू कर दी है।","ଆପଣ ଡେଲିଭରି ଆରମ୍ଭ କରିଛନ୍ତି।"],
 RIDER_DELIVERED:["you’ve completed the delivery.","आपने डिलीवरी पूरी कर दी है।","ଆପଣ ଡେଲିଭରି ସମ୍ପୂର୍ଣ୍ଣ କରିଛନ୍ତି।"],
};
export function greeting(name:string,language="en"){
 const token=name.trim().split(/\s+/)[0];
 const first=/^[\p{L}\p{M}’'-]{1,32}$/u.test(token)? " "+token:"";
 return (language==="or"?"ନମସ୍କାର":language==="hi"?"नमस्ते":"Hello")+first+", ";
}
export function orderGreeting(name:string,status:string,language="en"){
 const line=lines[status]?.[language==="or"?2:language==="hi"?1:0];
 return greeting(name,language)+(line|| (language==="or"?"ଅର୍ଡର ସ୍ଥିତି ବଦଳିଛି।":language==="hi"?"ऑर्डर की स्थिति बदल गई है।":"the order status has changed."));
}
