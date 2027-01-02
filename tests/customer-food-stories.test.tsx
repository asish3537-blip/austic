import test from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {foodStories,dailyFoodStory,foodStoryForMeal,storyText} from "../lib/food-stories";
import {CustomerUpdateStrip,DishFoodStory} from "../components/customer-update-strip";
import {HomeCarousel} from "../components/home-carousel";
import type {HighlightOrder} from "../lib/customer-home-highlights";
test("food stories rotate in IST date order without repetition across a complete cycle",()=>{
 const ids=Array.from({length:foodStories.length},(_,i)=>dailyFoodStory(new Date(Date.UTC(2026,11,29+i)).toISOString().slice(0,10)).id);
 assert.equal(new Set(ids).size,foodStories.length);
 assert.equal(dailyFoodStory("2026-12-29").id,ids[0]);
 assert.equal(dailyFoodStory(new Date(Date.UTC(2026,11,29+foodStories.length)).toISOString().slice(0,10)).id,ids[0]);
 for(const story of foodStories){assert.match(story.source,/^https:\/\//);for(const lang of ["en","hi","or"] as const){assert.ok(storyText(story.name,lang));assert.ok(storyText(story.fact,lang));assert.ok(storyText(story.idea,lang));}}
});
test("contextual stories only match the meal name, not invented dish histories",()=>{
 assert.equal(foodStoryForMeal("Chicken Biryani")?.id,"biryani");
 assert.equal(foodStoryForMeal("Dahi Bara Aloodum")?.id,"dahibara");
 assert.equal(foodStoryForMeal("Vegetable suji upma"),undefined);
 assert.equal(foodStoryForMeal(""),undefined);
 assert.match(renderToStaticMarkup(<DishFoodStory name="Chicken Biryani"/>),/Did you know\?/);
 assert.equal(renderToStaticMarkup(<DishFoodStory name="Vegetable suji upma"/>),"");
});
const active:HighlightOrder={id:"active",status:"PREPARING",items:[{mealName:"Dalma",quantity:1}],kitchenName:"Local kitchen",scheduledFor:"2026-12-29T12:00:00Z",href:"/customer/orders#order-active",paymentDue:false};
test("separate update tabs show actual offers and all active statuses, payment due first",()=>{
 const html=renderToStaticMarkup(<CustomerUpdateStrip today="2026-12-29" orders={[active,{...active,id:"pending",href:"/customer/purchases#order-pending",paymentDue:true}]} offer={{id:"",headline:"Free first delivery",text:"First delivery"}}/>);
 assert.ok(html.indexOf("Payment pending")<html.indexOf("Preparing"));
 assert.match(html,/Active orders/);assert.match(html,/Free first delivery/);assert.match(html,/Did you know\?/);
 assert.ok(html.indexOf("Did you know?")<html.indexOf("Active orders"));
 assert.match(html,/data-update-tab="info" aria-pressed="true"[^>]*>Did you know/);
 assert.match(html,/data-update-tab="orders" aria-pressed="false"/);
 assert.match(html,/class="pk-update-action">View details/);
 assert.match(html,/Explore Indian foods/);assert.match(html,/Today’s pick:/);
 assert.match(html,/href="\/customer\/purchases#order-pending"/);
 assert.equal((html.match(/data-card-count="2"/g)??[]).length,2);
});
test("no fictitious offer or order without eligible data",()=>{
 const html=renderToStaticMarkup(<CustomerUpdateStrip today="2026-12-29"/>);
 assert.match(html,/data-card-count="1"/);assert.match(html,/Did you know\?/);
 assert.match(html,/aria-pressed="true"[^>]*>Did you know\?/);
 assert.doesNotMatch(html,/Free first delivery|Payment pending|Your active order/);assert.match(html,/No active orders/);
});
test("home updates and dish stories render only triggers until the viewport modal is requested",()=>{
 const html=renderToStaticMarkup(<CustomerUpdateStrip today="2026-12-29" offer={{id:"",headline:"Free first delivery",text:"First delivery"}}/>);
 assert.equal((html.match(/aria-haspopup="dialog"/g)??[]).length,2);
 assert.doesNotMatch(html,/<dialog\b/);
 assert.doesNotMatch(html,/class="pk-shelf-arrows"/);
 assert.match(renderToStaticMarkup(<HomeCarousel id="test-meals" title="Meals" count={2}><span>One</span><span>Two</span></HomeCarousel>),/class="pk-shelf-arrows"/);
 const dish=renderToStaticMarkup(<DishFoodStory name="Chicken Biryani"/>);
 assert.match(dish,/aria-haspopup="dialog"/);
 assert.doesNotMatch(dish,/<dialog\b/);
});
test("consolidated booking requests appear separately from physical paid order tracking",()=>{
 const bookings=[{id:"request",status:"REQUESTED",summary:{mode:"prepaid",trips:[{kitchen:"Kitchen",meals:["Rice","Paneer"]}]}},{id:"accepted",status:"ACCEPTED",summary:{mode:"prepaid",trips:[{kitchen:"Kitchen",meals:["Dalma"]}]}},{id:"already-placed",status:"PLACED",summary:{mode:"prepaid",trips:[{kitchen:"Kitchen",meals:["Do not duplicate"]}]}}];
 const html=renderToStaticMarkup(<CustomerUpdateStrip bookings={bookings} orders={[{...active,status:"OUT_FOR_DELIVERY"}]}/>);
 assert.match(html,/Awaiting kitchen approval/);assert.match(html,/Payment pending/);assert.match(html,/Out for delivery/);assert.match(html,/data-card-count="3"/);assert.doesNotMatch(html,/Do not duplicate/);assert.match(html,/href="\/customer\/cart#meal-review"/);
});

test("Food discovery is a compact text-only dialog trigger, with the daily dish name",()=>{
 const html=renderToStaticMarkup(<CustomerUpdateStrip today="2027-01-01"/>);
 const trigger=html.match(/<button[^>]*class="pk-update-card pk-update-story"[^>]*>[\s\S]*?<\/button>/)?.[0];
 assert.ok(trigger);assert.match(trigger,/Explore Indian foods/);assert.match(trigger,/Today’s pick:/);
 assert.match(trigger,/aria-haspopup="dialog"/);assert.doesNotMatch(trigger,/<img|<svg|pk-update-picture|pk-update-arrow/);
});
