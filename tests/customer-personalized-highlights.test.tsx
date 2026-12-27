import test from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {highlightPriority,selectCustomerHighlightKitchens} from "../lib/customer-home-highlights";
import type {CustomerKitchen} from "../lib/customer-kitchen-types";
import {OfferHero} from "../components/offer-hero";

const meal={id:"menu",name:"Dal rice",category:"VEGETARIAN",tier:"BASE",components:[],price:100,serviceDate:"2026-12-24",deliveryTime:"12:30",servings:2,oneTimeOnly:true};
const kitchen=(id:string,extra:Partial<CustomerKitchen>={}):CustomerKitchen=>({id,name:id,motherName:"Cook",city:"City",locality:"Locality",cuisine:"Odia",rating:4,distanceKm:1,canDeliver:true,meals:[meal],...extra});
const recent=kitchen("New local kitchen",{joinedAt:Date.now(),distanceKm:.5});
const favorite=kitchen("My saved kitchen",{isFavorite:true,distanceKm:2});
const invalid=kitchen("Unavailable",{canDeliver:false,isFavorite:true,distanceKm:0});
const unknown=kitchen("No pin",{distanceKm:undefined,isFavorite:true});
const soldOut=kitchen("Sold out",{isFavorite:true,meals:[{...meal,servings:0}]});
test("recommendation prioritizes real available favourite, then recent local kitchen",()=>{
 const output=selectCustomerHighlightKitchens([invalid,unknown,soldOut,recent,favorite],"vegetarian","once");
 assert.equal(output.recommended?.id,favorite.id);
 assert.equal(output.newKitchen?.id,recent.id);
 assert.equal(selectCustomerHighlightKitchens([recent],"non-vegetarian","once").recommended,null);
 assert.equal(selectCustomerHighlightKitchens([recent],"all","subscription").recommended,null);
 assert.equal(selectCustomerHighlightKitchens([recent],"all","once").recommended?.id,recent.id);
});
test("priority uses active orders, address settings, eligible offer and unread account updates",()=>{
 const order={id:"order",items:[{mealName:"Chicken biryani combo",quantity:1}],status:"PREPARING",kitchenName:"Kitchen",scheduledFor:"2026-12-24T06:30:00Z",href:"/customer/orders#order-order",paymentDue:false};
 const offer={id:"",headline:"Free first delivery",text:"Eligible first delivery"};
 const notice={title:"New neighbourhood available",createdAt:"2026-12-20T06:30:00Z"};
 assert.deepEqual(highlightPriority({order,hasPin:true,offer,notice,newKitchen:null}),{first:"order",latest:"notice"});
 assert.deepEqual(highlightPriority({order:null,hasPin:false,offer,notice:null,newKitchen:null}),{first:"address",latest:"offer"});
 assert.deepEqual(highlightPriority({order:null,hasPin:true,offer,notice:null,newKitchen:null}),{first:"offer",latest:"store"});
 const {recommended,newKitchen}=selectCustomerHighlightKitchens([favorite,recent],"all","once");
 const html=renderToStaticMarkup(<OfferHero greeting={{text:"Good afternoon, {name}",name:"Asish"}} order={order} offer={offer} kitchen={recommended} newKitchen={newKitchen} notice={notice} hasPin available mode="once"/>);
 assert.equal(html.match(/aria-roledescription="slide"/g)?.length,5);
 assert.match(html,/Chicken biryani combo/);
 assert.ok(html.indexOf("Good afternoon, Asish")<html.indexOf("Welcome to Paustik."));
 assert.ok(html.indexOf("Welcome to Paustik.")<html.indexOf("Chicken biryani combo"));
 assert.doesNotMatch(html,/Paustik Pay|View coupons &amp; vouchers/);
 assert.match(html,/pk-video-hero/);
 assert.doesNotMatch(html,/P-1/);
 assert.match(html,/My saved kitchen/);
 assert.match(html,/New neighbourhood available/);
 assert.match(html,/\/customer\/orders#order-order/);
 assert.match(html,/#customer-discover-filters/);

 assert.match(html,/Next update/);
 assert.match(html,/Previous update/);
});
