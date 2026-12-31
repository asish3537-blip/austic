"use client";
import {ShareCoins} from "./invite-coins";
import {useEffect,useRef,useState} from "react";
type Rewards={enabled:boolean;hasCustomer:boolean;walletCredit:number|null;canRedeem:boolean;review:boolean;coins:{total:number;welcome:number;streak:{day:string;claimed:boolean}[];activities:{id:string;kind:string;delta:number;createdAt:string}[];awards:{orderNumber:string;coins:number;at:string|null}[];uses:{orderNumber:string;coins:number;released:boolean;pending:boolean}[]}};
const date=(at:string|null)=>at?new Date(at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})+" IST":"Date unavailable";
export function CoinRewardsPanel(){
 const [data,setData]=useState<Rewards|null>(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const key=useRef<string|null>(null);
 useEffect(()=>{
  let active=true;
  const load=async()=>{try{const r=await fetch("/api/rewards",{cache:"no-store"});const d=await r.json();if(active&&r.ok)setData(d);}catch{}};
  void load();window.addEventListener("paustik-wallet-updated",load);
  return()=>{active=false;window.removeEventListener("paustik-wallet-updated",load)};
 },[]);
 async function redeem(){
  if(busy||!data?.canRedeem)return;
  setBusy(true);setMessage("");key.current??=crypto.randomUUID();
  try{
   const r=await fetch("/api/rewards",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"redeem",requestId:key.current})});
   const d=await r.json();if(!r.ok)throw Error(d.error||"Could not redeem coins.");
   key.current=null;setMessage("₹5 credited to your Paustik Pay wallet.");window.dispatchEvent(new Event("paustik-wallet-updated"));
  }catch(e){setMessage(e instanceof Error?e.message:"Check wallet activity before retrying.")}finally{setBusy(false)}
 }
 if(!data?.enabled)return null;
 const {coins}=data;
 return <section className="customer-wallet" aria-label="Paustik Pay coin rewards"><div className="customer-wallet-heading"><div><h2>Paustik Pay rewards</h2><small>500 coins = ₹5 meal credit</small></div><strong>{coins.total} coins</strong></div>
 {data.walletCredit!==null&&<p>Available Paustik Pay credit: ₹{data.walletCredit.toFixed(2)}</p>}
 <ShareCoins/>
 <h3>7-day login streak</h3><ul aria-label="Daily login rewards">{coins.streak.map(x=><li key={x.day}><span>{x.day}</span><b>{x.claimed?"✓ +10 coins":"Not claimed"}</b></li>)}</ul>
 <p>Earn 10 coins each day you sign in, and 1–100 per eligible paid, completed order. Credits can be used for Paustik orders, not withdrawn.</p>
 <button type="button" className="button button-small" disabled={!data.canRedeem||busy} onClick={()=>void redeem()}>{busy?"Redeeming…":"Redeem 500 coins for ₹5"}</button>
 {!data.hasCustomer&&<p>Link a customer workspace to redeem your meal credit.</p>}{data.review&&<p>Your wallet is under review.</p>}{message&&<p role="status">{message}</p>}
 <details><summary>Coin activity</summary><ul>{coins.welcome>0&&<li><span>Welcome coins</span><b>+{coins.welcome}</b></li>}{coins.activities.map(a=><li key={a.id}><span>{a.kind==="DAILY_LOGIN"?"Daily login":a.kind==="INVITE"?"Friend joined":"Wallet redemption"}<small>{date(a.createdAt)}</small></span><b>{a.delta>0?"+":""}{a.delta}</b></li>)}{coins.awards.map(a=><li key={a.orderNumber}><span>{a.orderNumber}<small>{date(a.at)}</small></span><b>+{a.coins}</b></li>)}{coins.uses.map(u=><li key={"use"+u.orderNumber}><span>{u.orderNumber} · {u.released?"Released":u.pending?"Reserved":"Used"}</span><b>{u.released?"":"−"}{u.coins}</b></li>)}</ul></details></section>
}
