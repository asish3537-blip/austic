import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {createRequire} from "node:module";
// Use the same tsx loader and React instance as the renderer.
const {AppFeatureShowcase} = createRequire(import.meta.url)("../components/app-feature-showcase.tsx");
test("all ten feature controls belong to the dual-screen preview",()=>{
 const html=renderToStaticMarkup(<AppFeatureShowcase/>);
 const start=html.indexOf('class="duo-device"');
 assert(start>0);
 const device=html.slice(start);
 assert.equal((device.match(/aria-controls="duo-preview-content"/g)||[]).length,10);
 for(const label of ["Meal Plans","Order a Meal","Mother Kitchens","Homemade Foods","Local delivery","Orders &amp; tracking","ASAP Delivery","Start a Mother Kitchen","ScooFoo","Get the app"])assert(device.includes(label),label);
 assert(!html.includes('class="feature-side"'));
 assert(device.includes('href="/browse"'));
 assert(device.includes("Preview only."));
 assert(device.includes("odia-thali.webp"));
});
