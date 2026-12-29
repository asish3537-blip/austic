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
test("real payment due precedes active order, real offer and daily story",()=>{
 const html=renderToStaticMarkup(<CustomerUpdateStrip today="2026-12-29" orders={[active,{...active,id:"pending",href:"/customer/purchases#order-pending",paymentDue:true}]} offer={{id:"",headline:"Free first delivery",text:"First delivery"}}/>);
 assert.ok(html.indexOf("Payment pending")<html.indexOf("Your active order"));
 assert.ok(html.indexOf("Your active order")<html.indexOf("Free first delivery"));
 assert.ok(html.indexOf("Free first delivery")<html.indexOf("Did you know?"));
 assert.match(html,/href="\/customer\/purchases#order-pending"/);
 assert.match(html,/data-card-count="4"/);
});
test("no fictitious offer or order without eligible data",()=>{
 const html=renderToStaticMarkup(<CustomerUpdateStrip today="2026-12-29"/>);
 assert.match(html,/data-card-count="1"/);assert.match(html,/Did you know\?/);
 assert.doesNotMatch(html,/Free first delivery|Payment pending|Your active order/);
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
