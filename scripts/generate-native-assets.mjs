import {localDeliveryCopy} from "../lib/local-delivery-copy.ts";
import fs from 'node:fs/promises';
import {PILOT_KITCHENS} from '../lib/pilot-catalog.ts';
import {serviceLabel} from '../lib/service-labels.ts';
import {translated} from '../lib/ui-translations.ts';
import {orderExperienceCopy} from '../lib/order-experience-copy.ts';
const assets='android/app/src/main/assets';
await fs.mkdir(assets+'/food',{recursive:true});
await fs.mkdir(assets+'/fonts',{recursive:true});
for(const name of ['manrope','notosansdevanagari','notosansoriya']){await fs.copyFile('public/fonts/'+name+'.ttf',assets+'/fonts/'+name+'.ttf');await fs.copyFile('public/fonts/'+name+'-LICENSE.txt',assets+'/fonts/'+name+'-LICENSE.txt');}
for(const style of ['Regular','Bold'])await fs.copyFile('public/fonts/paustik/PaustikSans-'+style+'.otf',assets+'/fonts/PaustikSans-'+style+'.otf');
await fs.copyFile('public/fonts/paustik/LICENSE.txt',assets+'/fonts/PaustikSans-LICENSE.txt');
await fs.writeFile(assets+'/review-demo.json',JSON.stringify(PILOT_KITCHENS.map(k=>({...k,locality:k.area,cuisine:'Practice meals · no food delivery'}))));
await fs.copyFile('public/assets/paustik-green-k-wordmark.png',assets+'/paustik-logo.png');
await fs.copyFile('public/icons/pausstik-app-512.png','android/app/src/main/res/drawable-nodpi/pausstik.png');
for(const name of ['egg','paneer','chicken','desi-chicken','mutton','mushroom'])await fs.copyFile('public/assets/pilot-'+name+'-curry.jpg',assets+'/food/'+name+'.jpg');
await fs.copyFile('lib/meal-illustrations.json',assets+'/food/meal-illustrations.json');
for(const {file} of JSON.parse(await fs.readFile('lib/meal-illustrations.json','utf8')))await fs.copyFile('public/assets/meal-illustrations/'+file,assets+'/food/'+file);
await fs.copyFile('public/assets/home-one-day-v2.webp',assets+'/food/default.webp');
await fs.copyFile('public/assets/sonali-sattu-illustration-v1.webp',assets+'/food/sattu.webp');
await fs.copyFile('public/assets/pilot-photo-credits.json',assets+'/photo-credits.json');
let source=await fs.readFile('android/app/src/main/java/in/paustik/mobile/KitchenActivity.java','utf8');
for(let i=0;i<8;i++)source=source.replace(/("(?:\\.|[^"\\])*")\s*\+\s*("(?:\\.|[^"\\])*")/g,(_,a,b)=>{try{return JSON.stringify(JSON.parse(a)+JSON.parse(b));}catch{return a+" + "+b;}});
const keys=new Set([...source.matchAll(/\b(?:label|button|field|choice|page|info|t)\(\s*"([^"\n]+)"/g)].map(m=>m[1]));
// Labels selected by a conditional expression are not visible to the literal matcher.
for (const key of ["Your neighbourhood", "One-time meals", "Meal subscriptions", "View menu", "View subscription menu", "ScooFoo", "All periods", "Daily meals", "Weekly meal plans", "Delivery unavailable", "Check postcode & location", "{count} kitchens available", "Marketplace could not load.", "No products match your filters.", "All meals", "Breakfast", "Lunch", "Dinner", "Paustik Pantry", "Explore meals", "View more", "Good morning, {name}", "Good afternoon, {name}", "Good evening, {name}", "Weekly plans", "Any diet", "Any delivery", "Delivery available", "More filters", "Order reference", "Order history", "No active orders"]) keys.add(key);
for(const s of ['OK','Cancel','Menu','Checkout','Online','Offline','Home','Orders','Account','Food shop','Sign in','Practice order','ORDER PLACED','CONFIRMED','PREPARING','READY FOR PICKUP','PICKED UP','OUT FOR DELIVERY','DELIVERED','CANCELLED'])keys.add(s);
for(const key of ["Vegetarian meal","Egg meal","Paneer meal","Chicken meal","Desi chicken meal","Mutton meal","Mushroom meal","Sattu","Sweets","Pickles","Other","Vegetarian","Vegan","Non-vegetarian","Reset password","Welcome back","Payment confirmation is pending. Check order status."])keys.add(key);
let overrides={};try{overrides=JSON.parse(await fs.readFile('android/native-copy.json','utf8'));}catch{}
Object.assign(overrides,JSON.parse(await fs.readFile('android/test-payment-copy.json','utf8')));
const languages={en:{},hi:{},or:{}},missing=[];
for(const [key,values] of Object.entries({...orderExperienceCopy,...localDeliveryCopy})){keys.add(key);overrides[key]={hi:values[0],or:values[1]};}
for(const key of Object.keys(overrides))keys.add(key);
for(const key of keys){languages.en[key]=key;for(const language of ['hi','or']){const value=overrides[key]?.[language]??serviceLabel(key,language)??translated(key,language);languages[language][key]=value;if(value===key&&!/^https?:|^₹|^Paustik/.test(key)&&!/^\s*[\d✓·\s]+$/.test(key))missing.push({key,language});}}
await fs.writeFile(assets+'/native-translations.json',JSON.stringify(languages));
await fs.mkdir('output/PhonePeNative14',{recursive:true});
await fs.writeFile('output/PhonePeNative14/missing-translations.json',JSON.stringify(missing,null,2));
console.log('Native assets prepared. UI keys:',keys.size,'Untranslated entries:',missing.length);
