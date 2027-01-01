import test from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {OrderSwipe} from "../components/order-swipe";

test("swipe checkout shows the actual total, discount and amount due with a named fallback",()=>{
 const html=renderToStaticMarkup(<OrderSwipe total={245.31} discount={30} due={200} onConfirm={()=>{}}/>);
 for(const text of ["Total bill","245.31","You save","30","Amount due","200","Swipe to order","Confirm order"])assert.ok(html.includes(text),text);
});
test("swipe checkout with no discount does not invent a saving and disables confirmation",()=>{
 const html=renderToStaticMarkup(<OrderSwipe total={100} disabled onConfirm={()=>{}}/>);
 assert.match(html,/data-disabled="true"/);
 assert.match(html,/<button[^>]*disabled/);
 assert.doesNotMatch(html,/You save/);
});
