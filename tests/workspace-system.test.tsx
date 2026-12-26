import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {PhotoStatusBadge} from "../components/photo-status";
import {WorkspaceState} from "../components/workspace-state";
import {OrderMilestoneList} from "../components/order-milestones";

test("common photo statuses distinguish verification, required evidence and unavailable evidence",()=>{
 for(const [status,label] of [["verified","Verified by Paustik"],["unverified","Unverified photo"],["required","Photo required"],["pending","Awaiting photo"],["unavailable","Photo unavailable"]] as const){
  const html=renderToStaticMarkup(<PhotoStatusBadge status={status} qualifier/>);
  assert(html.includes(label));assert(html.includes('data-photo-status="'+status+'"'));
  assert.equal(html.includes("Photo match only"),status==="verified");
 }
});
test("shared workspace states expose accessible loading and retry controls",()=>{
 const loading=renderToStaticMarkup(<WorkspaceState kind="loading" title="Loading"/>);
 assert.match(loading,/aria-busy="true"/);assert.match(loading,/role="status"/);
 const error=renderToStaticMarkup(<WorkspaceState kind="error" title="Could not load"/>);
 assert.match(error,/role="alert"/);assert.match(error,/Try again/);
 assert.doesNotMatch(renderToStaticMarkup(<WorkspaceState kind="empty" title="No orders"/>),/Try again/);
});
test("shared milestones display recorded timestamps only and identify current or stopped order",()=>{
 const events=[{status:"ORDER_PLACED",at:"2026-12-21T10:00:00Z"}];
 const html=renderToStaticMarkup(<OrderMilestoneList status="PREPARING" events={events}/>);
 assert.equal((html.match(/aria-current="step"/g)||[]).length,1);
 assert.doesNotMatch(html,/<time /,"Never label an earlier booking time as preparation");
 const preparing=renderToStaticMarkup(<OrderMilestoneList status="PREPARING" events={[...events,{status:"PREPARING",at:"2026-12-21T11:00:00Z"}]}/>);
 assert.match(preparing,/dateTime="2026-12-21T11:00:00Z"/i);
 const cancelled=renderToStaticMarkup(<OrderMilestoneList status="CANCELLED" events={events}/>);
 assert.match(cancelled,/Order cancelled/);assert.match(cancelled,/data-state="stopped"/);assert.doesNotMatch(cancelled,/aria-current="step"/);
});
