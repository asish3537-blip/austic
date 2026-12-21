import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import type {AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {GuestOnly, SessionView} from "../components/session-view";
import {HelpTopics} from "../components/help-topics";
import PilotStart from "../app/pilot/start/page";

async function render(identity:string|null) {
 const page = await PilotStart();
 return renderToStaticMarkup(<AppRouterContext.Provider value={{} as AppRouterInstance}>
   <SessionView identity={identity}>
    <GuestOnly fallback={<span>Workspace</span>}>Guest</GuestOnly>
    <HelpTopics/>{page}
   </SessionView>
 </AppRouterContext.Provider>);
}
test("guest pages keep sign-in and account creation",async()=>{
 const html=await render(null);
 assert.match(html,/href="\/sign-in"/);
 assert.match(html,/href="\/sign-up"/);
});
for(const role of ["CUSTOMER","MOTHER","DELIVERY_AGENT","ADMIN"]){
 test(role+" sees workspace actions on public pages",async()=>{
   const html=await render("test:"+role+":ACTIVE");
   assert.match(html,/Workspace/);
   assert.doesNotMatch(html,/href="\/(?:sign-in|sign-up|join\/|admin-sign-in)/);
 });
}
