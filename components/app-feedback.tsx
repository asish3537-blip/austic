"use client";
import {useActionState,useState} from "react";
import {sendAppFeedback} from "@/lib/send-app-feedback";
import Link from "next/link";
export function FeedbackForm(){
 const [result,submit,pending]=useActionState(sendAppFeedback,"");
 const [note,setNote]=useState("");
 const [topic,setTopic]=useState("Navigation");
 const [rating,setRating]=useState("");
 if(result==="saved")return <section role="status" className="asap-info"><h2>Thanks for helping us improve.</h2><p>Your feedback is with the Paustik team.</p></section>;
 return <form className="asap-info" action={submit}>
  <label>What are you reviewing?
   <select name="topic" value={topic} onChange={e=>setTopic(e.target.value)}>{["Navigation","Meals & menus","ASAP Delivery","Checkout","Sign-in","Other"].map(t=><option key={t}>{t}</option>)}</select>
  </label>
  <fieldset><legend>How easy was it?</legend>
   <div>{["1","2","3","4","5"].map(n=><label key={n}><input type="radio" name="rating" value={n} checked={rating===n} onChange={()=>setRating(n)} required/><span>{n}</span></label>)}</div>
   <small>1 · Very difficult　 5 · Very easy</small>
  </fieldset>
  <label>What worked or got in your way?
   <textarea name="note" value={note} onChange={e=>setNote(e.target.value)} rows={4} minLength={3} maxLength={600} required/>
  </label>
  <small>Shared privately with Paustik support under your account. Leave out addresses, payment details and codes.</small>
  {result&&<p role="alert">{result}</p>}
  <button className="button" disabled={pending}>{pending?"Sending…":"Send feedback"}</button>
  <Link href="/help">Need help with an order?</Link>
 </form>;
}