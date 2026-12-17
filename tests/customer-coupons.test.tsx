import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {CouponShelf} from "../components/coupon-shelf";
const meal={code:"MEAL10",kind:"PERCENT",value:10,cap:50,minimum:150,endsAt:"2027-12-31T00:00:00.000Z"};
test("customer coupon shelf separates delivery from food and shows limits",()=>{
 const html=renderToStaticMarkup(<CouponShelf items={[meal,{...meal,code:"RIDE",kind:"DELIVERY_2",value:30}]}/>);
 for(const text of ["MEAL10","10% off food","₹50","₹150","RIDE","30% off delivery","one code","Copy"])assert.ok(html.includes(text));
});
test("unavailable coupon service and no current offers are distinct",()=>{
 assert.match(renderToStaticMarkup(<CouponShelf items={[]}/>),/No active codes/);
 assert.match(renderToStaticMarkup(<CouponShelf items={null}/>),/load offers/);
});
