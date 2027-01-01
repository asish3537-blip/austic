import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {KitchenSamples,MarketSlides,ProductChoices} from "../components/market-highlights";
test("proposed menus have no booking or payment action",()=>{
 const html=renderToStaticMarkup(<KitchenSamples/>);
 for(const word of ["Lakshmi","Arnapura","Orders closed","₹69","₹79","₹99"])assert.ok(html.includes(word));
 assert.equal(html.match(/<select/g)?.length,6);
 assert.doesNotMatch(html,/<form|<button|href=/);
});
test("offer leads the slide list and shop filters keep selected state",()=>{
 const html=renderToStaticMarkup(<MarketSlides><section>offer first</section></MarketSlides>);
 assert.ok(html.indexOf("offer first")<html.indexOf("mode=subscription"));
 assert.match(html,/customer\/marketplace/);
 const tabs=renderToStaticMarkup(<ProductChoices category="SWEETS" choose={()=>{}}/>);
 assert.equal(tabs.match(/aria-pressed="true"/g)?.length,1);
 assert.match(tabs,/Sweets/);
});
test("video hero shows five real indicators while retaining every slide",()=>{
 const html=renderToStaticMarkup(<MarketSlides video sharedBackdrop slides={Array.from({length:8},(_,i)=>({title:"Slide "+i,content:<section>Item {i}</section>}))}/>);
 assert.equal(html.match(/aria-roledescription="slide"/g)?.length,8);
 assert.equal(html.match(/aria-pressed="(?:true|false)"/g)?.length,5);
 assert.match(html,/aria-label="Slide 4"/);
 assert.doesNotMatch(html,/aria-label="Slide 5"/);
 assert.equal(html.match(/aria-pressed="true"/g)?.length,1);
 const short=renderToStaticMarkup(<MarketSlides video sharedBackdrop slides={[{title:"Only real slide",content:<section>Only</section>}]}/>);
 assert.equal(short.match(/aria-pressed="(?:true|false)"/g)?.length,1);
});
