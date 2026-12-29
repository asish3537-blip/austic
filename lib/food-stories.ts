import type {UiLanguage} from "./ui-translations";

type Localized = readonly [string,string,string];
export type FoodStory = { id:string; name:Localized; aliases:readonly string[]; fact:Localized; idea:Localized; source:string; category:"VEGETARIAN"|"NON_VEGETARIAN" };
const odisha = "https://odishatourism.gov.in/en";
const east = odisha+"/destinations/jajpur";
const west = odisha+"/destinations/balangir";
const north = odisha+"/destinations/kendujhar";
export const foodStories:readonly FoodStory[]=[
 {id:"dahibara",name:["Dahi Bara Aloodum","दही बड़ा आलूदम","ଦହିବରା ଆଳୁଦମ"],aliases:["dahi bara","dahibara","dahi vada","dahi wada","aloo dum","aloodum","ଦହିବରା","ଆଳୁଦମ","दही बड़ा"],category:"VEGETARIAN",source:odisha+"/destinations/kataka",
 fact:["Cuttack is especially known for this beloved pairing of dahi bara and spicy potato curry.","कटक दही बड़ा और मसालेदार आलू की इस लोकप्रिय जोड़ी के लिए प्रसिद्ध है।","କଟକ ଦହିବରା ଓ ମସଲାଦାର ଆଳୁଦମର ଏହି ଲୋକପ୍ରିୟ ଯୋଡ଼ି ପାଇଁ ପ୍ରସିଦ୍ଧ।"],
 idea:["Try serving the bara with fresh coriander and a pinch of roasted cumin.","ताज़ा धनिया और थोड़ा भुना जीरा डालकर परोसें।","ତାଜା ଧନିଆ ଓ ଅଳ୍ପ ଭଜା ଜିରା ଦେଇ ପରିବେଷଣ କରନ୍ତୁ।"]},
 {id:"pakhala",name:["Pakhala","पखाला","ପଖାଳ"],aliases:["pakhala","pakhal","ପଖାଳ","पखाला"],category:"VEGETARIAN",source:odisha+"/destinations/bhubaneswar",
 fact:["Pakhala is a familiar Odia rice dish, particularly enjoyed in the summer with assorted sides.","पखाला ओडिशा का जाना-पहचाना चावल का व्यंजन है, जिसे गर्मियों में अलग-अलग व्यंजनों के साथ खाया जाता है।","ପଖାଳ ଓଡ଼ିଶାର ପରିଚିତ ଭାତ ଖାଦ୍ୟ, ବିଶେଷକରି ଗ୍ରୀଷ୍ମରେ ବିଭିନ୍ନ ତରକାରୀ ସହ ଖିଆଯାଏ।"],
 idea:["For a fresh version, serve safely chilled cooked rice with water, curd and roasted vegetables.","ताज़े रूप में सुरक्षित तरीके से ठंडे किए हुए पके चावल को पानी, दही और भुनी सब्ज़ियों के साथ परोसें।","ତାଜା ପଖାଳ ପାଇଁ ସୁରକ୍ଷିତ ଭାବେ ଥଣ୍ଡା କରାଯାଇଥିବା ଭାତକୁ ପାଣି, ଦହି ଓ ଭଜା ପରିବା ସହ ପରିବେଷଣ କରନ୍ତୁ।"]},
 {id:"dalma",name:["Dalma","दालमा","ଡାଲମା"],aliases:["dalma","dalama","ଡାଲମା","दालमा"],category:"VEGETARIAN",source:odisha+"/international-sand-art-festival",
 fact:["Dalma brings lentils and vegetables together and is a staple of Odia home cooking.","दालमा में दाल और सब्ज़ियाँ साथ पकती हैं और यह ओडिया घरों का लोकप्रिय व्यंजन है।","ଡାଲମାରେ ଡାଲି ଓ ପରିବା ଏକାଠି ରନ୍ଧାଯାଏ; ଏହା ଓଡ଼ିଆ ଘରର ପରିଚିତ ଖାଦ୍ୟ।"],
 idea:["Use seasonal vegetables and finish with toasted cumin or a ginger tempering.","मौसमी सब्ज़ियाँ डालें और भुने जीरे या अदरक का तड़का दें।","ଋତୁକାଳୀନ ପରିବା ଦେଇ ଶେଷରେ ଭଜା ଜିରା ବା ଅଦାର ଛୁଙ୍କ ଦିଅନ୍ତୁ।"]},
 {id:"chhena-poda",name:["Chhena Poda","छेना पोड़ा","ଛେନା ପୋଡ଼"],aliases:["chhena poda","chena poda","chenna poda","ଛେନା ପୋଡ଼","ଛେନାପୋଡ଼","छेना पोड़ा"],category:"VEGETARIAN",source:odisha+"/chhenapoda",
 fact:["This signature Odia dessert is baked with fresh chhena, developing a caramelised outer layer.","यह खास ओडिया मिठाई ताज़े छेना से बेक की जाती है, जिससे बाहर कैरमल की परत बनती है।","ଏହି ବିଶେଷ ଓଡ଼ିଆ ମିଠା ତାଜା ଛେନାରୁ ପୋଡ଼ାଯାଏ, ଫଳରେ ବାହାରେ ସୁନେଲି ପରତ ହୁଏ।"],
 idea:["A little cardamom can give a lovely aroma; let the baked dessert cool before slicing.","थोड़ी इलायची अच्छी खुशबू देती है; काटने से पहले मिठाई ठंडी होने दें।","ଅଳ୍ପ ଅଳେଇଚ ସୁଗନ୍ଧ ଦିଏ; କାଟିବା ପୂର୍ବରୁ ମିଠାକୁ ଥଣ୍ଡା ହେବାକୁ ଦିଅନ୍ତୁ।"]},
 {id:"santula",name:["Santula","संतुला","ସନ୍ତୁଳା"],aliases:["santula","santoola","ସନ୍ତୁଳା","संतुला"],category:"VEGETARIAN",source:north,
 fact:["Santula is one of Odisha’s comforting home-style vegetable preparations.","संतुला ओडिशा के घरेलू सब्ज़ी व्यंजनों में से एक है।","ସନ୍ତୁଳା ଓଡ଼ିଶାର ସରଳ ଘରୋଇ ପରିବା ଖାଦ୍ୟ ମଧ୍ୟରୁ ଗୋଟିଏ।"],
 idea:["Try a mix of pumpkin, potato and other seasonal vegetables with gentle seasoning.","कद्दू, आलू और मौसमी सब्ज़ियों को हल्के मसाले के साथ आज़माएँ।","କଖାରୁ, ଆଳୁ ଓ ଋତୁକାଳୀନ ପରିବାକୁ ହାଲୁକା ମସଲା ସହ ରାନ୍ଧନ୍ତୁ।"]},
 {id:"macha-besara",name:["Macha Besara","माछ बेसरा","ମାଛ ବେସର"],aliases:["macha besara","machha besara","fish besara","fish mustard","ମାଛ ବେସର","माछ बेसरा"],category:"NON_VEGETARIAN",source:east,
 fact:["Mustard-flavoured fish is a distinctive part of coastal Odia cooking.","सरसों के स्वाद वाली मछली ओडिशा के तटीय खानपान की खासियत है।","ସୋରିଷ ସ୍ୱାଦର ମାଛ ଉପକୂଳ ଓଡ଼ିଆ ରୋଷେଇର ଏକ ବିଶେଷ ଖାଦ୍ୟ।"],
 idea:["Try a freshly ground mustard paste with turmeric, then cook fish thoroughly before serving.","ताज़ी पिसी सरसों और हल्दी डालें, और परोसने से पहले मछली पूरी तरह पकाएँ।","ତାଜା ବଟା ସୋରିଷ ଓ ହଳଦୀ ଦିଅନ୍ତୁ, ପରିବେଷଣ ପୂର୍ବରୁ ମାଛକୁ ଭଲଭାବେ ରାନ୍ଧନ୍ତୁ।"]},
 {id:"arisa",name:["Arisa Pitha","अरिसा पीठा","ଆରିସା ପିଠା"],aliases:["arisa","arisha","ଆରିସା","अरिसा"],category:"VEGETARIAN",source:west,
 fact:["Arisa Pitha is a traditional Odia rice cake enjoyed during festivals and special occasions.","अरिसा पीठा ओडिशा का पारंपरिक चावल का पकवान है जो त्योहारों और खास अवसरों पर खाया जाता है।","ଆରିସା ପିଠା ଓଡ଼ିଶାର ପାରମ୍ପରିକ ଚାଉଳ ପିଠା, ପର୍ବପର୍ବାଣୀ ଓ ବିଶେଷ ଅବସରରେ ଖିଆଯାଏ।"],
 idea:["Rice flour and jaggery make a wonderful starting point; try a little sesame for texture.","चावल का आटा और गुड़ इस्तेमाल करें; थोड़ा तिल बनावट में अच्छा लगता है।","ଚାଉଳ ଚୁନା ଓ ଗୁଡ଼ ବ୍ୟବହାର କରନ୍ତୁ; ଅଳ୍ପ ରାଶି ଦାଣା ଦିଅନ୍ତୁ।"]},
 {id:"manda",name:["Manda Pitha","मंडा पीठा","ମଣ୍ଡା ପିଠା"],aliases:["manda pitha","manda pitha","ମଣ୍ଡା ପିଠା","मंडा पीठा"],category:"VEGETARIAN",source:west,
 fact:["Manda Pitha belongs to Odisha’s diverse festival rice-cake traditions.","मंडा पीठा ओडिशा की विविध त्योहारों वाली चावल के पकवानों की परंपरा का हिस्सा है।","ମଣ୍ଡା ପିଠା ଓଡ଼ିଶାର ବିଭିନ୍ନ ପାରମ୍ପରିକ ପର୍ବ ପିଠା ମଧ୍ୟରୁ ଗୋଟିଏ।"],
 idea:["Try a coconut and jaggery filling wrapped in soft rice dough and steamed.","नारियल और गुड़ की भराई चावल के मुलायम आटे में लपेटकर भाप में पकाएँ।","ନଡ଼ିଆ ଓ ଗୁଡ଼ର ପୁରକୁ ନରମ ଚାଉଳ ମଣ୍ଡରେ ଭରି ଭାପରେ ସିଝାନ୍ତୁ।"]},
 {id:"enduri",name:["Enduri Pitha","एंडुरी पीठा","ଏଣ୍ଡୁରି ପିଠା"],aliases:["enduri","enduri pitha","ଏଣ୍ଡୁରି","एंडुरी"],category:"VEGETARIAN",source:odisha+"/destinations/phulbani",
 fact:["Haldi Patra Enduri Pitha is a traditional Odia preparation associated with turmeric leaves.","हल्दी पत्र एंडुरी पीठा ओडिशा का पारंपरिक व्यंजन है जिसमें हल्दी के पत्ते इस्तेमाल होते हैं।","ହଳଦୀ ପତ୍ର ଏଣ୍ଡୁରି ପିଠା ଓଡ଼ିଶାର ପାରମ୍ପରିକ ଖାଦ୍ୟ, ଯେଉଁଥିରେ ହଳଦୀ ପତ୍ର ବ୍ୟବହୃତ ହୁଏ।"],
 idea:["Steam the filled batter in clean turmeric leaves for their gentle aroma.","स्वच्छ हल्दी के पत्तों में भरावन वाला घोल भाप में पकाएँ।","ସଫା ହଳଦୀ ପତ୍ରରେ ପୁର ଦିଆ ଆଣକୁ ଭାପରେ ସିଝାନ୍ତୁ।"]},
 {id:"kakara",name:["Kakara Pitha","काकरा पीठा","କାକରା ପିଠା"],aliases:["kakara","kakra","କାକରା","काकरा"],category:"VEGETARIAN",source:west,
 fact:["Kakara is another traditional pitha served at Odia celebrations.","काकरा ओडिशा के उत्सवों में परोसा जाने वाला एक और पारंपरिक पीठा है।","କାକରା ଓଡ଼ିଆ ପର୍ବପର୍ବାଣୀରେ ପରିବେଷଣ ହେଉଥିବା ଅନ୍ୟ ଏକ ପାରମ୍ପରିକ ପିଠା।"],
 idea:["Try a coconut filling with cardamom for a fragrant sweet centre.","खुशबूदार मीठी भराई के लिए नारियल और इलायची आज़माएँ।","ସୁଗନ୍ଧିତ ମିଠା ପୁର ପାଇଁ ନଡ଼ିଆ ଓ ଅଳେଇଚ ଦିଅନ୍ତୁ।"]},
 {id:"mandia",name:["Mandia","मांडिया","ମାଣ୍ଡିଆ"],aliases:["mandia","mandiya","ragi","finger millet","ମାଣ୍ଡିଆ","मांडिया","रागी"],category:"VEGETARIAN",source:north,
 fact:["Mandia, or finger millet, is a familiar ingredient in regional Odia cooking, especially in western and northern areas.","मांडिया या रागी ओडिशा के क्षेत्रीय खानपान में, खासकर पश्चिमी और उत्तरी इलाकों में, परिचित अनाज है।","ମାଣ୍ଡିଆ ଓଡ଼ିଶାର ଆଞ୍ଚଳିକ ଖାଦ୍ୟରେ, ବିଶେଷକରି ପଶ୍ଚିମ ଓ ଉତ୍ତର ଅଞ୍ଚଳରେ ପରିଚିତ ଶସ୍ୟ।"],
 idea:["Try a cooked mandia porridge with a little cardamom or a savoury seasoning.","मांडिया का पका दलिया थोड़ी इलायची या नमकीन मसाले के साथ आज़माएँ।","ମାଣ୍ଡିଆ ଜାଉରେ ଅଳ୍ପ ଅଳେଇଚ ବା ଲୁଣ ମସଲା ଦେଇ ଆଜମାଇ ଦେଖନ୍ତୁ।"]},
 {id:"biryani",name:["Biryani","बिरयानी","ବିରିୟାନୀ"],aliases:["biryani","biriyani","briyani","ବିରିୟାନୀ","ବିରିୟାନି","बिरयानी"],category:"NON_VEGETARIAN",source:"https://www.hcicolombo.gov.in/content/ICCR-E-Newsletter-Mar-2023.pdf#page=3",
 fact:["Biryani has many regional traditions and competing origin stories; there is no single agreed discovery date. Layering aromatic rice with spiced ingredients is a familiar tradition.","बिरयानी की कई क्षेत्रीय परंपराएँ और उत्पत्ति की अलग-अलग कहानियाँ हैं; खोज की कोई एक सर्वमान्य तारीख नहीं है। सुगंधित चावल और मसालेदार सामग्री की परतें इसकी परिचित शैली हैं।","ବିରିୟାନୀର ଅନେକ ଆଞ୍ଚଳିକ ପରମ୍ପରା ଓ ଉତ୍ପତ୍ତି କାହାଣୀ ରହିଛି; ଗୋଟିଏ ସର୍ବସମ୍ମତ ଆବିଷ୍କାର ତାରିଖ ନାହିଁ। ସୁଗନ୍ଧିତ ଭାତ ଓ ମସଲା ଦିଆ ସାମଗ୍ରୀର ପରତ ଏହାର ପରିଚିତ ଶୈଳୀ।"],
 idea:["Try mint, fried onions and gentle spices for the layers. If using chicken, cook it thoroughly before serving.","परतों में पुदीना, तला प्याज़ और हल्के मसाले आज़माएँ। चिकन इस्तेमाल करें तो परोसने से पहले पूरी तरह पकाएँ।","ପରତରେ ପୁଦିନା, ଭଜା ପିଆଜ ଓ ହାଲୁକା ମସଲା ଦିଅନ୍ତୁ। ଚିକେନ୍ ବ୍ୟବହାର କଲେ ପରିବେଷଣ ପୂର୍ବରୁ ଭଲଭାବେ ରାନ୍ଧନ୍ତୁ।"]},
];
export function storyText(value:Localized,language:UiLanguage){return value[language==="hi"?1:language==="or"?2:0];}
function score(id:string){let h=2166136261;for(const c of id){h=Math.imul(h^c.charCodeAt(0),16777619);}return h>>>0;}
const dailyRotation=[...foodStories].sort((a,b)=>score(a.id)-score(b.id)||a.id.localeCompare(b.id));
/** Deterministically shuffle the order once and rotate with the IST date. This
 * avoids repeat stories, reload jitter, tracking or per-user database writes. */
export function dailyFoodStory(isoDate:string):FoodStory {
 const parsed=Date.parse(isoDate+"T00:00:00Z");
 const day=Number.isFinite(parsed)?Math.floor(parsed/86400000):0;
 return dailyRotation[((day%dailyRotation.length)+dailyRotation.length)%dailyRotation.length];
}
function normalized(s:string){return s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim();}
export function foodStoryForMeal(name?:string):FoodStory|undefined {
 if(!name)return undefined;
 const title=" "+normalized(name)+" ";
 return foodStories.find(story=>story.aliases.some(alias=>title.includes(" "+normalized(alias)+" ")));
}
