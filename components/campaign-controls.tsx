"use client";
import {useActionState,useState} from "react";
import {manageCampaign} from "@/lib/campaign-actions";
export function CampaignControls({id,active}:{id?:string;active?:boolean}){
 const [notice,action,busy]=useActionState(manageCampaign,"");
 const [kind,setKind]=useState("DELIVERY_2");
 return <form action={action}>
 {id?<><input type="hidden" name="id" value={id}/>{!active&&<><label><input type="checkbox" name="email"/> Email on next dashboard visit to eligible customers opted into offers, once per voucher</label><br/><label><input name="confirm" type="checkbox" required/> I approve this live discount and the selected channels</label></>}</>:<div className="profit-fields">
 <label>Voucher code<input required name="code" minLength={4} maxLength={14} pattern="[a-zA-Z0-9]{4,14}" placeholder="NEXT50"/></label>
 <label>Order<select value={kind} name="kind" onChange={e=>setKind(e.target.value)}><option value="DELIVERY_2">Second</option><option value="DELIVERY_3">Third</option></select></label>
 <label>Delivery discount %<input required type="number" min="1" max="100" key={kind} name="value" defaultValue={kind==="DELIVERY_2"?50:30}/></label>
 <label>Maximum per checkout ₹<input required type="number" name="cap" min="1" max="150" defaultValue="30"/></label>
 <label>Total redemptions<input required type="number" min="1" max="10000" name="limit" defaultValue="50"/></label>
 <label>Days from draft date<input required type="number" min="1" max="90" name="days" defaultValue="7"/></label></div>}
 <div className="profit-tools"><button type="submit" name="action" value={id?active?"pause":"publish":"draft"} disabled={busy}>{busy?"Saving…":id?active?"Pause campaign":"Publish campaign":"Save draft"}</button></div>
 <p role="status">{notice}</p></form>
}