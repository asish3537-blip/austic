"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { DeliveryChimeControl, useDeliveryChime } from "@/components/delivery-chime";
import { AppIcon } from "@/components/app-icon";
import { PILOT_KITCHENS, pilotMenus, type PilotMeal, type PilotKitchen } from "@/lib/pilot-catalog";
import { weekMenus, weekEnd } from "@/lib/tasting-week";
import { indiaDate } from "@/lib/service-windows";
import { PILOT_STEPS } from "@/lib/pilot-payment-policy";
import { tastingWeekCheckoutPrice } from "@/lib/pilot-checkout-price";

const catalogue = pilotMenus(weekMenus);
const tabs = [
  ["Meals","home","customer"], ["Orders","orders","customer"], ["Kitchen","meal","mother"],
  ["Rider","jobs","courier"], ["Profile","people","customer"]
] as const;
type Tab = typeof tabs[number][0];
type Order = {
  id:string; status:string; quantity:number; createdAt:string; amountPaise:number;
  pickupCode?:string; deliveryCode?:string;
  snapshot:{kitchenId:string; area:string; mealId:string; mealName:string; example?:boolean;
    dates:string[]; foodPaise:number; deliveryPaise:number; platformFeePaise?:number; discountPaise:number};
};
type State = {kitchens:PilotKitchen[]; orders:Order[]; startRequired?:boolean};
const pictures = Object.fromEntries(PILOT_KITCHENS.map(k => [k.meals[0].tier,k.image]));
function photo(dish:PilotMeal) {
  if (dish.id==="breakfast") return "/assets/home-fresh.avif";
  if (dish.id==="special") return "/assets/home-regional.avif";
  return pictures[dish.tier];
}
const categories = ["All","Breakfast","Dalma","Paneer","Chicken","Egg","Mushroom","Biryani"];
const money = (amount:number) => "₹"+(amount/100).toLocaleString("en-IN",{maximumFractionDigits:2});
const veg = (dish:PilotMeal) => ["BASE","CHEESE","MUSHROOM"].includes(dish.tier);
const statusName = (status:string) => status.replaceAll("_"," ").toLowerCase();
const articles = [
  ["A little taste of Odisha","Dalma combines lentils and vegetables in one pot. Pumpkin adds sweetness, while toasted cumin and dried chilli bring a smoky finish. Try the Kesura lunch with rice."],
  ["How to try a delivery","Place a test order, then switch to Kitchen to confirm, prepare and pack it. In Rider, accept the job. Use the pickup code from Kitchen and the delivery code from Orders. All three views share your private test account."],
  ["Plan your week","Select a regular lunch and choose three or more days at checkout. The bill includes ₹9 per day for a simulated delivery. Choose a single day for breakfast or the biryani special."]
];
async function api(query:string, body?:object) {
  const result=await fetch("/api/pilot?week=1"+query,{
    cache:"no-store",method:body?"POST":"GET",
    headers:body?{"Content-Type":"application/json"}:undefined,body:body?JSON.stringify(body):undefined
  });
  const response=await result.json();
  if (!result.ok) throw Error(response.error || "Please retry.");
  return response;
}

export function TastingApp(){
  const [tab,setTab]=useState<Tab>("Meals");
  const [state,setState]=useState<State>({kitchens:catalogue,orders:[]});
  const [busy,setBusy]=useState(true);
  const [message,setMessage]=useState("");
  const [search,setSearch]=useState("");
  const [category,setCategory]=useState("All");
  const [vegetarian,setVegetarian]=useState(false);
  const [budget,setBudget]=useState(false);
  const [savedOnly,setSavedOnly]=useState(false);
  const [saved,setSaved]=useState<string[]>([]);
  const [ratings,setRatings]=useState<Record<string,number>>({});
  const [selected,setSelected]=useState(catalogue[0].id);
  const [dishId,setDishId]=useState("");
  const [sheet,setSheet]=useState<"menu"|"bill"|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [quantity,setQuantity]=useState(1);
  const [days,setDays]=useState(1);
  const [date,setDate]=useState(indiaDate());
  const [coupon,setCoupon]=useState("");
  const requestKey=useRef("");
  const role=tabs.find(item=>item[0]===tab)![2];
  const kitchen=state.kitchens.find(k=>k.id===selected) || state.kitchens[0];
  const dish=kitchen.meals.find(m=>m.id===dishId);
  const bill=tastingWeekCheckoutPrice(dish?.price||0,quantity,days,coupon);
  const [today]=useState(indiaDate);
  const maxDays=Math.min(7,1+Math.round((Date.parse(indiaDate(weekEnd))-Date.parse(date))/86400000));
  const [menuGroup,setMenuGroup]=useState("All");
  const [retry,setRetry]=useState(0);
  const [newJob, setNewJob] = useState<Order | null>(null);
  const mutationVersion = useRef(0);
  const mutationPending = useRef(false);
  const chime = useDeliveryChime();
  const playChime = chime.play;
  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    let readyJobs: Set<string> | undefined;
    async function load(initial = false) {
      const version = mutationVersion.current;
      if (initial) { setBusy(true); setNewJob(null); }
      try {
        if (mutationPending.current) return;
        const data: State = await api("&role=" + role);
        if (!active || version !== mutationVersion.current) return;
        if (role === "courier") {
          const ready = (data.orders ?? []).filter(order => order.status === "READY_FOR_PICKUP" && !order.snapshot.example);
          const seen = readyJobs;
          const fresh = seen && ready.find(order => !seen.has(order.id));
          readyJobs = new Set(ready.map(order => order.id));
          if (fresh) {
            setNewJob(fresh);
            playChime();
          }
        }
        setState(data.startRequired ? { kitchens: catalogue, orders: [], startRequired: true } : data);
      } catch {
        if (active && initial) setMessage("Could not load the test account. Tap Refresh to retry.");
      } finally {
        if (active && initial) setBusy(false);
        if (active && role === "courier") timer = window.setTimeout(() => void load(), 5000);
      }
    }

    const initialTimer=window.setTimeout(()=>void load(true),0);
    return () => {
      window.clearTimeout(initialTimer);
      active = false;
      window.clearTimeout(timer);
    };
  }, [role, retry, playChime]);
  useEffect(()=>{
    const timer = window.setTimeout(()=>{
    try {
      setSaved(JSON.parse(localStorage.getItem("tasting-saved")||"[]"));
      setRatings(JSON.parse(localStorage.getItem("tasting-ratings")||"{}"));
    } catch { /* Device storage is optional. */ }
    },0);
    return ()=>window.clearTimeout(timer);
  },[]);
  useEffect(()=>{
    if(sheet) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0,0);
    } else dialog.current?.close();
  },[sheet]);
  function go(next:Tab){
    setSheet(null);
    setMessage("");
    setTab(next);
    window.scrollTo(0,0);
  }
  function menu(k:PilotKitchen){
    setSelected(k.id);
    setMenuGroup("All");
    setMessage("");
    setSheet("menu");
  }
  function add(k:PilotKitchen,m:PilotMeal){
    setSelected(k.id);
    setDishId(m.id);
    setQuantity(1);
    setDays(1);
    setDate(indiaDate());
    setCoupon("");
    setMessage("");
    requestKey.current=crypto.randomUUID();
    setSheet("bill");
  }
  function save(id:string){
    const next=saved.includes(id)?saved.filter(v=>v!==id):[...saved,id];
    setSaved(next);
    try { localStorage.setItem("tasting-saved",JSON.stringify(next)); } catch {}
  }
  async function run(payload?:object, success?:string){
    if(busy || mutationPending.current)return;
    mutationPending.current = true;
    mutationVersion.current += 1;
    setBusy(true);
    setMessage("");
    try {
      if(state.startRequired) await api("&start=1",{});
      if(payload) await api("",payload);
      const fresh=await api("&role="+role);
      setState(fresh);
      if(success) setMessage(success);
      return true;
    } catch(error) {
      setMessage(error instanceof Error?error.message:"Please retry.");
      return false;
    } finally {
      mutationPending.current = false;
      setBusy(false);
    }
  }
  async function checkout(){
    if(!dish)return;
    if(await run({action:"checkout",requestKey:requestKey.current,kitchenId:kitchen.id,mealId:dish.id,
      quantity,days,serviceDate:date,couponCode:coupon,acknowledged:true}))go("Orders");
  }
  async function publish(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const fields=new FormData(form);
    const meal={name:fields.get("name"),price:Number(fields.get("price")),description:fields.get("description"),
      tier:fields.get("tier"),servings:12,oneTimeOnly:true};
    if(await run({action:"saveMeal",kitchenId:kitchen.id,meal},"Dish added to "+kitchen.area+". Open Meals to see it."))form.reset();
  }
  const results=state.kitchens.flatMap(k=>{
    if(savedOnly&&!saved.includes(k.id))return [];
    const meals=k.meals.filter(m=>
      (!vegetarian||veg(m))&&(!budget||m.price<100)&&
      (category==="All"||(category==="Breakfast"?m.id==="breakfast":m.name.includes(category)||m.name.toLowerCase().includes(category.toLowerCase())))&&
      [k.name,k.area,k.city,m.name,m.description].join(" ").toLowerCase().includes(search.toLowerCase().trim()));
    return meals.length?[{k,meals}]:[];
  });
  const notice=message&&<p role="status" className="tw-note">{message} <button onClick={()=>{setMessage("");setRetry(v=>v+1);}}>Refresh</button></p>;
  const access=state.startRequired&&<button className="tw-primary" disabled={busy} onClick={()=>void run(undefined,"Your test account is ready.")}>Start private test account →</button>;
  const orders=state.orders.filter(o=>role==="customer"||
    (role==="mother"?!["CANCELLED","DELIVERED"].includes(o.status):["READY_FOR_PICKUP","DELIVERY_ASSIGNED","PICKED_UP","OUT_FOR_DELIVERY","DELIVERED"].includes(o.status)&&!o.snapshot.example));
  const checks=orders.map(o=>{
    const item=o.snapshot;
    const k=state.kitchens.find(v=>v.id===item.kitchenId);
    const m=k?.meals.find(v=>v.id===item.mealId);
    const step=PILOT_STEPS.findIndex(v=>v===o.status);
    const next=PILOT_STEPS[step+1];
    const action=role==="mother"&&step>=0&&step<3||role==="courier"&&step>=3&&next;
    const code=next==="PICKED_UP"||next==="DELIVERED";
    function advance(status:string, value?:string){
      void run({action:"advance",orderId:o.id,status,role,code:value});
    }
    return <article className="tw-box" key={o.id}>
      <div className="tw-row">
        {k&&<Image src={k.image} width={54} height={54} alt=""/>}
        <div><strong>{item.area} Kitchen</strong><small>{item.example?"Example order":"#"+o.id.slice(0,8)} · {item.dates[0]}</small></div>
        <b>{money(o.amountPaise)}</b>
      </div>
      <p>{o.quantity} × {item.mealName} · {item.dates.length} day(s)</p>
      <strong className="tw-status">{statusName(o.status)}</strong>
      {role==="customer"&&o.deliveryCode&&step>=4&&step<7&&<p>Delivery code · {o.deliveryCode}</p>}
      {role==="mother"&&o.pickupCode&&[3,4].includes(step)&&<p>Pickup code · {o.pickupCode}</p>}
      {action&&<form className="tw-row" onSubmit={e=>{e.preventDefault();advance(next,code?String(new FormData(e.currentTarget).get("code")):undefined);}}>
        {code&&<label>{next==="PICKED_UP"?"Code from Kitchen":"Code from Orders"}<input required name="code" pattern="[0-9]{4}" maxLength={4} inputMode="numeric"/></label>}
        <button className="tw-primary" disabled={busy}>{["Confirm order","Start cooking","Ready for pickup","Accept job","Confirm pickup","Start delivery","Deliver"][step]}</button>
      </form>}
      {role==="customer"&&<>
        {step>=0&&step<3&&<button onClick={()=>go("Kitchen")}>Open Kitchen →</button>}
        {step>=3&&step<7&&<button onClick={()=>go("Rider")}>Open Rider →</button>}
        {[0,1].includes(step)&&<button disabled={busy} onClick={()=>advance("CANCELLED")}>Cancel order</button>}
        <details><summary>Order details & bill</summary>
          <p>Food · {money(item.foodPaise)}<br/>Delivery · {money(item.deliveryPaise)}{item.platformFeePaise !== undefined && <><br/>Platform fee · {money(item.platformFeePaise)}</>}<br/>Discount · −{money(item.discountPaise)}</p>
          <b>Simulated total · {money(o.amountPaise)}</b>
          <p>Test payment · Bhubaneswar<br/>{new Date(o.createdAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</p>
          <Link href="/help">Help & support →</Link>
        </details>
        {step===7&&<div className="tw-row tw-stars">{[1,2,3,4,5].map(n=><button key={n} aria-label={"Rate "+n+" stars"} aria-pressed={n<=ratings[o.id]} onClick={()=>{
          const updated={...ratings,[o.id]:n};
          setRatings(updated);
          try {localStorage.setItem("tasting-ratings",JSON.stringify(updated));}catch{}
        }}>★</button>)}
        {k&&m&&<button disabled={!m.servings} onClick={()=>add(k,m)}>Reorder ↻</button>}</div>}
      </>}
    </article>;
  });
  return <main className="tw">
    <div className="tw-top">
      <Link href="/" aria-label="Paustik home"><Image src="/assets/paustik-green-k-wordmark.png" alt="Paustik" width={94} height={46}/></Link>
      <div className="tw-practice-title"><strong>Practice Kitchen</strong><small>Bhubaneswar · 14–21 Dec</small></div>
      <button aria-label="Test profile" onClick={()=>go("Profile")}><AppIcon name="people"/></button>
    </div>
    <div className="tw-strip">Test only · No charges or physical deliveries</div>
    {!sheet&&notice}
    {tab==="Meals"&&<>
      <div className="tw-search">
        <input type="search" placeholder="Search kitchens or dishes" aria-label="Search kitchens or dishes" value={search} onChange={e=>setSearch(e.target.value)}/>
        <button aria-pressed={vegetarian} onClick={()=>setVegetarian(!vegetarian)}>● Veg</button>
      </div>
      {!search&&<div className="tw-hero">
        <small>PAUSTIK / TASTING WEEK</small>
        <h1>From Odisha,<br/>with love.</h1>
        <button onClick={()=>menu(state.kitchens[0])}>Explore Kesura →</button>
      </div>}
      <div className="tw-scroll tw-categories">
        {categories.map((label,i)=><button key={label} aria-pressed={category===label} onClick={()=>setCategory(label)}>
          <Image width={60} height={60} alt="" src={[catalogue[0].image,photo(catalogue[0].meals[3]),catalogue[0].image,pictures.CHEESE,pictures.CHICKEN,pictures.EGG,pictures.MUSHROOM,"/assets/home-regional.avif"][i]}/>
          {label}</button>)}
      </div>
      <div className="tw-scroll tw-chips">
        <button aria-pressed={budget} onClick={()=>setBudget(!budget)}>Under ₹100</button>
        <button aria-pressed={savedOnly} onClick={()=>setSavedOnly(!savedOnly)}>♥ Saved</button>
        <button onClick={()=>{setSearch("");setBudget(false);setVegetarian(false);setSavedOnly(false);setCategory("All");}}>Clear filters</button>
      </div>
      {results.length>0&&<>
        <h2>Today’s picks</h2>
        <div className="tw-scroll tw-picks">{results.slice(0,6).map(({k,meals})=>
          <button key={k.id} onClick={()=>menu(k)}>
            <Image src={photo(meals[0])} width={176} height={122} alt=""/>
            <strong>{meals[0].name}</strong><small>{k.area} · ₹{meals[0].price}</small>
          </button>)}</div>
      </>}
      <h2>{results.length} test kitchens</h2>
      {!results.length&&<p>Try another dish or clear your filters.</p>}
      <div className="tw-grid">{results.map(({k,meals})=><article className="tw-card" key={k.id}>
        <button className="tw-cover" onClick={()=>menu(k)}>
          <Image width={520} height={270} src={photo(meals[0])} alt=""/>
          <span>{meals[0].name} · ₹{meals[0].price}</span>
          <strong>{k.area} Kitchen</strong>
          <small>{meals.length} {meals.length===1?"dish":"dishes"} · From ₹{Math.min(...meals.map(m=>m.price))} · View menu →</small>
        </button>
        <button className="tw-heart" aria-label={"Save "+k.area} aria-pressed={saved.includes(k.id)} onClick={()=>save(k.id)}>{saved.includes(k.id)?"♥":"♡"}</button>
      </article>)}</div>
      <h2>Kitchen journal</h2>
      {articles.map(([title,body])=><details className="tw-box" key={title}><summary>{title}</summary><p>{body}</p></details>)}
      <small>Illustrative photos · <a href="/assets/pilot-photo-credits.json">Photo credits</a></small>
    </>}
    {tab==="Profile"&&<>
      <section className="tw-hero"><small>PAUSTIK / PRIVATE PILOT</small><h1>Test profile</h1>
        <p>{state.startRequired?"Create a private practice account.":"Customer · Kitchen · Rider"}</p>{access}</section>
      <div className="tw-box"><h2>Preferences</h2>
        <label className="tw-row">Vegetarian meals only<input type="checkbox" checked={vegetarian} onChange={()=>setVegetarian(!vegetarian)}/></label>
        <button onClick={()=>{setSavedOnly(true);go("Meals");}}>Saved kitchens · {saved.length} →</button>
        <button onClick={()=>go("Orders")}>Order history →</button>
      </div>
      <p>Switch roles below to test every step. Guest orders stay with this browser. Saved kitchens and ratings are local to this device.</p>
      <Link href="/browse">Return to Paustik →</Link>
    </>}
    {tab==="Kitchen"&&<>
      <h2>Mother Kitchen</h2>
      <section className="tw-box">
        <label>Manage a test menu<select value={selected} onChange={e=>setSelected(e.target.value)}>{state.kitchens.map(k=><option key={k.id} value={k.id}>{k.area}</option>)}</select></label>
        {kitchen.meals.map(m=><p className="tw-row" key={m.id}>{m.name}<b>₹{m.price}</b></p>)}
        <details><summary>＋ Add a dish</summary>
          <form onSubmit={publish} key={selected}>
            <label>Dish name<input name="name" required minLength={3} maxLength={90}/></label>
            <label>Main ingredient<select name="tier">{Object.keys(pictures).map(t=><option value={t} key={t}>{t==="BASE"?"Vegetarian":t==="CHEESE"?"Paneer":t.replace("_"," ")}</option>)}</select></label>
            <label>Ingredients & allergens<input name="description" required minLength={3} maxLength={300}/></label>
            <label>Price (₹)<input name="price" type="number" required min={1} max={10000}/></label>
            <button className="tw-primary" disabled={busy}>Publish test dish</button>
          </form>
        </details>
      </section>
    </>}
    {["Kitchen","Orders","Rider"].includes(tab)&&<>
      <h2>{tab==="Kitchen"?"Incoming · all kitchens":tab==="Rider"?"Delivery jobs":"Your orders"}</h2>
      {access}
      {tab === "Rider" && <>
        <DeliveryChimeControl chime={chime}/>
        {newJob && orders.some(order => order.id === newJob.id && order.status === "READY_FOR_PICKUP") &&
          <p role="status" className="tw-note">New practice delivery · {newJob.snapshot.area} Kitchen</p>}
      </>}
      {busy?<p role="status">Loading…</p>:checks.length?checks:<p>{tab==="Rider"?"Mark an order ready in Kitchen to see it here.":"Select a dish in Meals and place a test order."}</p>}
    </>}
    <nav aria-label="Test account views">{tabs.map(([label,icon])=><button key={label} disabled={busy} aria-current={tab===label?"page":undefined} onClick={()=>go(label)}><AppIcon name={icon}/>{label}</button>)}</nav>
    <dialog ref={dialog} onCancel={()=>setSheet(null)} aria-label="Test menu and checkout">
      <div className="tw-row"><h2>{kitchen.area} Kitchen</h2><button aria-label="Close" onClick={()=>setSheet(null)}>✕</button></div>
      {notice}
      {sheet==="menu"&&<>
        <div className="tw-scroll tw-chips">{["All","Breakfast","Lunch","Specials"].map(group=><button key={group} aria-pressed={menuGroup===group} onClick={()=>setMenuGroup(group)}>{group}</button>)}</div>
        {kitchen.meals.filter(m=>!vegetarian||veg(m)).filter(m=>menuGroup==="All"||menuGroup===(m.id==="breakfast"?"Breakfast":m.oneTimeOnly?"Specials":"Lunch")).map(m=>
          <article className="tw-dish" key={m.id}><div>
            <strong>{m.name}</strong><p>₹{m.price} · {veg(m)?"Veg":"Non-veg"}</p><small>{m.description}</small>
          </div><div><Image width={112} height={100} alt="" src={photo(m)}/><button disabled={!m.servings} onClick={()=>add(kitchen,m)}>Add ＋</button></div></article>)}
        {vegetarian&&<small>Only vegetarian dishes are shown. Turn off Veg in Meals for the complete menu.</small>}
      </>}
      {sheet==="bill"&&dish&&<>
        <button onClick={()=>menu(kitchen)}>← Change dish</button>
        <h2>{dish.name}</h2>
        <label>Quantity<select value={quantity} onChange={e=>setQuantity(Number(e.target.value))}>{[1,2,3].map(q=><option key={q}>{q}</option>)}</select></label>
        <label>First meal<input type="date" value={date} min={today} max={indiaDate(weekEnd)} onChange={e=>{setDate(e.target.value);setDays(1);}}/></label>
        {!dish.oneTimeOnly&&<label>Meal plan<select value={days} onChange={e=>setDays(Number(e.target.value))}>
          <option value="1">One time</option>{[3,4,5,6,7].filter(n=>n<=maxDays).map(n=><option key={n} value={n}>{n} days</option>)}
        </select></label>}
        <label>Test offer<select value={coupon} onChange={e=>setCoupon(e.target.value)}><option value="">No offer</option><option value="TEST10">10% off food · up to ₹100</option><option value="TESTDELIVERY">Free delivery</option></select></label>
        <h2>Bill summary</h2>
        <p className="tw-row">Food <b>{money(bill.foodPaise)}</b></p>
        <p className="tw-row">ASAP delivery <b>{money(bill.deliveryPaise)}</b></p>
        <p className="tw-row">Platform fee <b>{money(bill.platformFeePaise)}</b></p>
        <p className="tw-row">Discount <b>−{money(bill.discountPaise)}</b></p>
        <p>Test account · No charge or physical delivery</p>
        <button className="tw-primary" disabled={busy||!date||date<today||date>indiaDate(weekEnd)} onClick={()=>void checkout()}>Place test order · {money(bill.totalPaise)}</button>
      </>}
    </dialog>
  </main>;
}
