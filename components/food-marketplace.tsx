"use client";
import {useOfferWords} from "./coupon-shelf";
import {ProductChoices} from "./market-highlights";
import {MotherShopOverview} from "@/components/mother-shop-overview";
import {ProductPhoto,ProductPhotoPicker} from "@/components/product-photo";
import {productPhotoUrl} from "@/lib/product-photo-url";
import { UiText,UiDate,useUiLanguage } from "@/components/ui-language";
import { CheckoutReview, useCheckoutQuote, type CheckoutQuote } from "@/components/checkout-review";
import {SavedDeliveryAddressPicker} from "./saved-delivery-address";
import {useCallback,useEffect,useState,useRef,type FormEvent} from "react";
import Link from "next/link";
import {AppIcon} from "@/components/app-icon";
import {useRouter} from "next/navigation";
import {CatalogDetail} from "@/components/catalog-detail";
type Product={photoVerified?:boolean;hasImage?:boolean;serviceable?:boolean;deliveryAvailable?:boolean;id:string;name:string;kitchenId?:string;description:string|null;category:string;diet:string;price:number;unitLabel:string;stock:number;minQuantity:number;mode:string;prepMinutes:number;storage:string;shelfLifeHours:number;readyUntil?:string;published:boolean;active:boolean;updatedAt:string;ingredients:string[];allergens:string[];kitchen:string;locality:string;city:string};
type RequestRow={productId:string;id:string;quantity:number;status:string;version:number;scheduledFor:string;expiresAt:string;unitPrice:string;deliveryFee:string;history:{role:string;action:string;at:string;deliveryAt:string}[];snapshot:{directCheckout?:boolean;name:string;unit:string;ingredients?:string[];allergens?:string[];storage?:string;shelfLifeHours?:number;readyUntil?:string};product:{unitLabel:string;meal:{name:string;kitchen:{name:string}}};customer:{name:string};order:{orderNumber:string;status:string}|null};
const money=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(n);
const at=(v:string)=><UiDate value={v}/>;
const local=(s:string)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata",dateStyle:"short",timeStyle:"short"}).format(new Date(s)).replace(" ","T").slice(0,16);
function dateValue(v:FormDataEntryValue|null){return new Date(String(v)+":00+05:30").toISOString();}
export function FoodMarketplace({role,initialSearch="",kitchenId}:{role:"CUSTOMER"|"MOTHER"|"ADMIN";initialSearch?:string;kitchenId?:string}){
 const {t}=useUiLanguage();
 const [basket,setBasket]=useState<Record<string,{qty:number;date:string;price:number}>>({});
 const requestListLoaded=useRef(false);
 const [catalogAddressId,setCatalogAddressId]=useState(""); const catalogAddressRef=useRef("");
 const [focusedCheckout,setFocusedCheckout]=useState("");
 const [productProblem,setProductProblem]=useState("");
 const [showPastRequests,setShowPastRequests]=useState(false);
 const [editorOpen,setEditorOpen]=useState(false);
 const [photoInput,setPhotoInput]=useState<string|null|undefined>(undefined),[photoBusy,setPhotoBusy]=useState(false);
 useEffect(()=>{if(role!=="MOTHER"||new URLSearchParams(window.location.search).get("add")!=="product")return;const timer=window.setTimeout(()=>{setEditorOpen(true);document.getElementById("product-editor")?.scrollIntoView({block:"start"});},0);return()=>window.clearTimeout(timer);},[role]);
 const [showRequests,setShowRequests]=useState(role==="ADMIN");
 const router=useRouter(),[products,setProducts]=useState<Product[]>([]),[requests,setRequests]=useState<RequestRow[]>([]),[needsPin,setNeedsPin]=useState(false),[deliveryArea,setDeliveryArea]=useState(""),[loaded,setLoaded]=useState(false),[message,setMessage]=useState(""),[problem,setProblem]=useState(""),[busy,setBusy]=useState(""),[category,setCategory]=useState("ALL"),[search,setSearch]=useState(initialSearch),[editing,setEditing]=useState<Product|null>(null),[mode,setMode]=useState("MADE_TO_ORDER");
 const refresh=useCallback(async()=>{try{const r=await fetch(role==="MOTHER"?"/api/mother/products":role==="ADMIN"?"/api/admin/products":("/api/marketplace/products"+(catalogAddressId?"?addressId="+encodeURIComponent(catalogAddressId):"")),{cache:"no-store"}),d=await r.json();if(catalogAddressRef.current!==catalogAddressId)return;if(!r.ok)throw new Error(d.error||"Marketplace could not load.");setProducts(d.products||[]);setNeedsPin(Boolean(d.needsPin));setDeliveryArea(d.deliveryArea||"");if(role==="CUSTOMER"){const q=await fetch("/api/marketplace/product-requests",{cache:"no-store"}),b=await q.json();if(!q.ok)throw new Error(b.error);setRequests(b.requests??[]);if(!requestListLoaded.current){setShowRequests(((b.requests??[]) as RequestRow[]).some(r=>r.order?!["DELIVERED","CANCELLED","FAILED"].includes(r.order.status):["KITCHEN_REVIEW","CUSTOMER_CONFIRM"].includes(r.status)&&new Date(r.expiresAt)>new Date()));requestListLoaded.current=true;}}else {setRequests(d.requests||[]);if(role==="MOTHER"&&!requestListLoaded.current){setShowRequests(((d.requests??[]) as RequestRow[]).some(r=>r.order?!["DELIVERED","CANCELLED","FAILED"].includes(r.order.status):["KITCHEN_REVIEW","CUSTOMER_CONFIRM"].includes(r.status)&&new Date(r.expiresAt)>new Date()));requestListLoaded.current=true;}}setProblem("");}catch(e){setProblem(e instanceof Error?e.message:"Marketplace could not load.");}finally{if(catalogAddressRef.current===catalogAddressId)setLoaded(true);}},[role,catalogAddressId]);
 useEffect(()=>{const first=setTimeout(()=>void refresh(),0),timer=setInterval(()=>{if(document.visibilityState==="visible")void refresh();},30000);return()=>{clearTimeout(first);clearInterval(timer);};},[refresh]);
 async function post(path:string,payload:object){const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error(d.error||"Request could not save.");return d;}
 async function saveProduct(e:FormEvent<HTMLFormElement>){e.preventDefault();if(photoBusy)return;const el=e.currentTarget,f=new FormData(el);setBusy("product");setMessage("");try{const d=await post("/api/mother/products",{...(editing?{id:editing.id,expectedUpdatedAt:editing.updatedAt}:{}),image:photoInput,name:String(f.get("name")),description:String(f.get("description")),category:String(f.get("category")),diet:String(f.get("diet")),unitLabel:String(f.get("unitLabel")),price:Number(f.get("price")),stock:Number(f.get("stock")),minQuantity:Number(f.get("minQuantity")),mode,prepMinutes:Number(f.get("prepMinutes")),storage:String(f.get("storage")),shelfLifeHours:Number(f.get("shelfLifeHours")),readyUntil:mode==="READY"?dateValue(f.get("readyUntil")):null,ingredients:String(f.get("ingredients")),allergens:String(f.get("allergens")),active:f.get("active")==="on"});setMessage(d.message);setEditing(null);setPhotoInput(undefined);setEditorOpen(false);el.reset();await refresh();}catch(e){setProblem(e instanceof Error?e.message:"Product could not save.");}finally{setBusy("");}}
 async function requestProduct(event:FormEvent<HTMLFormElement>,product:Product,close:()=>void){
  event.preventDefault();
  if(busy)return;
  const form=new FormData(event.currentTarget);
  setBusy(product.id);setMessage("");setProductProblem("");
  try{
   const deliveryAt=form.get("deliveryAt");
   const result=await post("/api/marketplace/product-requests",{
    action:"create",productId:product.id,quantity:Number(form.get("quantity")),...(catalogAddressId?{addressId:catalogAddressId}:{}),
    ...(deliveryAt?{scheduledFor:dateValue(deliveryAt)}:{}),
   });
   setBasket(prev=>{const next={...prev};delete next[product.id];return next});
   setMessage(result.message);setFocusedCheckout(result.id);
   await refresh();
   setShowRequests(true);close();
   requestAnimationFrame(()=>document.getElementById("product-requests")?.scrollIntoView({block:"start"}));
  }catch(error){
   setProductProblem(error instanceof Error?error.message:"Request could not save.");
  }finally{setBusy("");}
 }
 async function respond(r:RequestRow,action:string,scheduledFor?:string,quote?:CheckoutQuote){setBusy(r.id);setMessage("");try{const d=await post("/api/marketplace/product-requests",{requestId:r.id,version:r.version,action,...(quote?{cod:quote.cod,quoteId:quote.quoteId,couponCode:quote.couponCode}:{}),...(scheduledFor?{scheduledFor}:{})});setMessage(d.message);await refresh();if(d.orderId&&role==="CUSTOMER"){window.dispatchEvent(new Event("paustik-wallet-updated"));router.push("/customer/purchases#order-history");router.refresh();}}catch(e){await refresh();setProblem(e instanceof Error?e.message:"Could not update the request.");}finally{setBusy("");}}
 const displayRequests=requests.filter(r=>role!=="MOTHER"||!r.snapshot.directCheckout||Boolean(r.order));
 const activeRequestCount=displayRequests.filter(r=>r.order?!["DELIVERED","CANCELLED","FAILED"].includes(r.order.status):["KITCHEN_REVIEW","CUSTOMER_CONFIRM"].includes(r.status)&&new Date(r.expiresAt)>new Date()).length;
 const visibleRequests=showPastRequests?displayRequests:displayRequests.filter(r=>r.order?!["DELIVERED","CANCELLED","FAILED"].includes(r.order.status):["KITCHEN_REVIEW","CUSTOMER_CONFIRM"].includes(r.status)&&new Date(r.expiresAt)>new Date());
 const [listingStatus, setListingStatus] = useState("ALL");
 const query = search.trim().toLowerCase();
 const offerWord=useOfferWords();
 const filtersActive = Boolean(query || category !== "ALL" || listingStatus !== "ALL");
 const shown = products.filter(product => {
  if (kitchenId && product.kitchenId !== kitchenId) return false;
  const searchable = [product.name, product.kitchen, product.locality].join(" ").toLowerCase();
  const matchesText = searchable.includes(query) || (query === "poda" && searchable.includes("podo"));
  const matchesCategory = category === "ALL" || product.category === category;
  const orderable = product.published && product.active && product.stock >= product.minQuantity;
  const matchesStatus = listingStatus === "ALL" || (listingStatus === "LISTED" ? orderable : !orderable);
  return matchesText && matchesCategory && matchesStatus;
 });
 function clearProductFilters() {
  setSearch("");
  setCategory("ALL");
  setListingStatus("ALL");
 }
 return <div className={"food-marketplace "+(role==="CUSTOMER"?"market-customer":role==="MOTHER"?"market-mother":"")}>{problem&&<p role="alert" className="market-alert"><UiText text={problem}/></p>}{message&&<p role="status" className="workspace-message"><UiText text={message}/></p>}<nav className="task-jumps" aria-label="Product shop shortcuts">{role==="CUSTOMER"&&<Link href="/customer/purchases"><UiText text="Purchases & tracking"/> →</Link>}{role!=="CUSTOMER"&&<a href="#product-filters"><UiText text="Browse and filter products ↓"/></a>}{role==="MOTHER"&&<a className="shop-add-action" href="#product-editor" aria-disabled={photoBusy||busy==="product"} onClick={e=>{if(photoBusy||busy==="product"){e.preventDefault();return;}setEditing(null);setPhotoInput(undefined);setEditorOpen(true);}}><span aria-hidden="true">＋</span><UiText text="Add a product ↓"/></a>}</nav>
 {role==="CUSTOMER"&&<SavedDeliveryAddressPicker value={catalogAddressId} onChange={id=>{catalogAddressRef.current=id;setCatalogAddressId(id);setProducts([]);setLoaded(false);}}/>}
 {role==="MOTHER"&&<MotherShopOverview kitchenName={products[0]?.kitchen} listed={loaded?products.filter(p=>p.published&&p.active&&p.stock>=p.minQuantity).length:null} requests={loaded?activeRequestCount:null} category={category} onCategory={setCategory}/>}<details id="product-requests" className="market-requests" open={showRequests} onToggle={e=>setShowRequests(e.currentTarget.open)}><summary><UiText text="Requests & orders"/> · {activeRequestCount}</summary><button type="button" className="plain-button" onClick={()=>setShowPastRequests(v=>!v)}><UiText text={showPastRequests?"Show active requests":"Show completed requests & history"}/></button>{[...visibleRequests].sort((a,b)=>Number(Boolean(b.order&&! ["DELIVERED","CANCELLED","FAILED"].includes(b.order.status))||["KITCHEN_REVIEW","CUSTOMER_CONFIRM"].includes(b.status))-Number(Boolean(a.order&&! ["DELIVERED","CANCELLED","FAILED"].includes(a.order.status))||["KITCHEN_REVIEW","CUSTOMER_CONFIRM"].includes(a.status))).map(r=>{const expired=new Date(r.expiresAt)<=new Date(),pending=["KITCHEN_REVIEW","CUSTOMER_CONFIRM"].includes(r.status)&&!expired;return <article className="dashboard-card" key={r.id}><div className="workspace-record-head"><strong>{r.snapshot?.name??r.product.meal.name}</strong><span><UiText text={r.order?r.order.status:r.snapshot.directCheckout&&r.status==="CUSTOMER_CONFIRM"&&!expired?"Ready for checkout":expired&&["KITCHEN_REVIEW","CUSTOMER_CONFIRM"].includes(r.status)?"EXPIRED":r.status}/></span></div><p>{r.quantity} × {r.snapshot?.unit??r.product.unitLabel} · {r.product.meal.kitchen.name}{role!=="CUSTOMER"?" · "+r.customer.name:""}</p><p><strong><UiText text={r.snapshot.directCheckout?"Estimated delivery:":"Proposed delivery:"}/>{at(r.scheduledFor)}</strong></p><p><UiText text="Food"/> {money(Number(r.unitPrice)*r.quantity)}</p>{pending&&<small><UiText text="Respond before"/>{at(r.expiresAt)}<UiText text=". No stock held yet."/></small>}{pending&&role==="MOTHER"&&r.status==="KITCHEN_REVIEW"&&<button className="button" disabled={busy===r.id} onClick={()=>void respond(r,"accept")}><UiText text="Accept requested time"/></button>}{pending&&role==="CUSTOMER"&&r.status==="CUSTOMER_CONFIRM"&&<><ProductCheckout initiallyOpen={focusedCheckout===r.id} requestId={r.id} busy={busy===r.id} available={products.some(p=>p.id===r.productId&&p.deliveryAvailable!==false&&p.serviceable!==false)} onConfirm={quote=>void respond(r,"confirm",undefined,quote)}/></>}{pending&&!r.snapshot.directCheckout&&((role==="MOTHER"&&r.status==="KITCHEN_REVIEW")||(role==="CUSTOMER"&&r.status==="CUSTOMER_CONFIRM"))&&<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void respond(r,role==="MOTHER"?"offer":"counter",dateValue(f.get("newTime")));}}><label><UiText text={role==="MOTHER"?"Propose ready / delivery time · IST":"Suggest another delivery time · IST"}/><input name="newTime" type="datetime-local" defaultValue={local(r.scheduledFor)} required/></label><button className="button button-quiet" disabled={busy===r.id}><UiText text="Send time proposal"/></button></form>}{pending&&role!=="ADMIN"&&<button type="button" className="plain-button" disabled={busy===r.id} onClick={()=>void respond(r,role==="CUSTOMER"?"cancel":"decline")}><UiText text={role==="CUSTOMER"?"Cancel request":"Decline request"}/></button>}{r.order&&<p><Link href={role==="CUSTOMER"?"/customer/purchases#order-history":role==="MOTHER"?"/mother/dashboard#incoming-orders":"/admin/orders"}><UiText text="View order"/>{r.order.orderNumber} · {r.order.status.replaceAll("_"," ")} →</Link></p>}<details><summary><UiText text="Product details at request"/></summary><p><UiText text="Ingredients:"/>{r.snapshot.ingredients?.join(", ")??"Not recorded"}</p><p><UiText text="Allergens:"/>{r.snapshot.allergens?.join(", ")??"Not recorded"}</p><p>{r.snapshot.storage} <UiText text="· Shelf life"/>{r.snapshot.shelfLifeHours} <UiText text="hours after preparation."/></p>{r.snapshot.readyUntil&&<p><UiText text="Ready batch expiry:"/>{at(r.snapshot.readyUntil)}</p>}</details><details><summary><UiText text={r.snapshot.directCheckout?"Order activity":"Time agreement history"}/></summary><ol>{r.history.map((h,i)=><li key={i}>{h.role} · {h.action} · {at(h.at)} <UiText text="· requested delivery"/>{at(h.deliveryAt)}</li>)}</ol></details></article>;})}{loaded&&!visibleRequests.length&&<div className="shop-request-empty"><span className="shop-empty-icon" aria-hidden="true"><AppIcon name="orders"/></span><div><strong><UiText text="No product requests yet."/></strong><p><UiText text="New requests will appear here for you to review."/></p></div></div>}</details>
{role==="ADMIN"&&<div className="market-intro"><p><UiText text="Homemade sattu, sweets, pickles and more, from Mother Kitchens near your saved delivery address."/></p><p><strong><UiText text="Choose your quantity, then continue to checkout."/></strong></p><small><UiText text="India time · delivery ends 9 p.m. · new pickups close 8:30 p.m."/></small><details><summary><UiText text="How product ordering works"/></summary><p><UiText text="Choose quantity, review the delivery time and checkout total, then place your order. Delivery timing follows the published preparation time; no time agreement is needed. Ready batches must arrive before expiry. Contact support if plans change."/></p></details></div>}
 {!loaded&&<p><UiText text="Loading marketplace…"/></p>}
 {role==="MOTHER"&&<details id="product-editor" className="dashboard-card market-editor" open={Boolean(editing)||editorOpen} onToggle={e=>setEditorOpen(e.currentTarget.open)}><summary><UiText text={editing?"Edit product":"Add a homemade product"}/></summary><form key={editing?.id??"new"} className="workspace-form" onSubmit={saveProduct}><ProductPhotoPicker value={photoInput} existingSrc={editing?.hasImage?productPhotoUrl(editing.id,editing.updatedAt):undefined} onChange={setPhotoInput} onBusyChange={setPhotoBusy} disabled={busy==="product"||photoBusy}/><div className="workspace-form-row"><label><UiText text="Product name"/><input name="name" minLength={3} maxLength={90} defaultValue={editing?.name} placeholder="e.g. Sweet sattu mix" required/></label><label><UiText text="Product category"/><select name="category" defaultValue={editing?.category??"SATTU"}><option value="SATTU"><UiText text="Sattu & breakfast staples"/></option><option value="SWEETS"><UiText text="Homemade sweets"/></option><option value="PICKLES"><UiText text="Pickles & accompaniments"/></option><option value="OTHER"><UiText text="Other homemade food"/></option></select></label><label><UiText text="Diet"/><select name="diet" defaultValue={editing?.diet??"VEGETARIAN"}><option value="VEGETARIAN"><UiText text="Vegetarian"/></option><option value="VEGAN"><UiText text="Vegan"/></option><option value="NON_VEGETARIAN"><UiText text="Non-vegetarian"/></option></select></label></div><label><UiText text="Description"/><textarea name="description" minLength={5} maxLength={500} defaultValue={editing?.description??""} required/></label><div className="workspace-form-row"><label><UiText text="Pack / unit"/><input name="unitLabel" minLength={2} maxLength={40} defaultValue={editing?.unitLabel} placeholder="e.g. 500 g pack or 1 kg box" required/></label><label><UiText text="Price per unit · ₹"/><input name="price" type="number" min={.01} max={10000} step=".01" defaultValue={editing?.price} required/></label><label><UiText text="Units available"/><input name="stock" type="number" min={0} max={1000} defaultValue={editing?.stock??10} required/></label><label><UiText text="Minimum units per order"/><input name="minQuantity" type="number" min={1} max={100} defaultValue={editing?.minQuantity??1} required/></label></div><div className="workspace-form-row"><label><UiText text="Readiness"/><select value={mode} onChange={e=>setMode(e.target.value)}><option value="MADE_TO_ORDER"><UiText text="Made to order"/></option><option value="READY"><UiText text="Prepared batch / ready now"/></option></select></label><label><UiText text="Minimum preparation minutes"/><input name="prepMinutes" type="number" min={0} max={2880} defaultValue={editing?.prepMinutes??60} required/><small><UiText text="A further 30-minute travel buffer applies."/></small></label>{mode==="READY"&&<label><UiText text="Ready batch expires · IST"/><input name="readyUntil" type="datetime-local" defaultValue={editing?.readyUntil?local(editing.readyUntil):""} required/></label>}<label><UiText text="Shelf life after preparation · hours"/><input name="shelfLifeHours" type="number" min={1} max={8760} defaultValue={editing?.shelfLifeHours??24} required/></label></div><label><UiText text="Ingredients · comma separated"/><input name="ingredients" minLength={2} maxLength={500} defaultValue={editing?.ingredients.join(", ")} required/></label><label><UiText text="Allergens · list them or enter None declared"/><input name="allergens" minLength={2} maxLength={300} defaultValue={editing?.allergens.join(", ")} required/></label><label><UiText text="Storage instructions"/><input name="storage" minLength={5} maxLength={300} defaultValue={editing?.storage} placeholder="e.g. Refrigerate after opening; use within stated shelf life" required/></label><label><input name="active" type="checkbox" defaultChecked={editing?.active??true}/> <UiText text="List while this kitchen is approved and accepting orders"/></label><button className="button" type="submit" disabled={busy==="product"||photoBusy}><UiText text={busy==="product"?"Saving…":"Save product"}/></button>{editing&&<button type="button" disabled={photoBusy||busy==="product"} onClick={()=>{setEditing(null);setPhotoInput(undefined);setEditorOpen(false);}}><UiText text="Cancel edit"/></button>}</form></details>}
 {role==="CUSTOMER"&&loaded&&products.length>0&&products.every(p=>p.serviceable===false||p.deliveryAvailable===false)&&<aside className="pk-area"><strong>{needsPin?offerWord("Select your address","अपना पता चुनें","ଠିକଣା ବାଛନ୍ତୁ"):offerWord("Delivery unavailable right now","अभी डिलीवरी उपलब्ध नहीं","ଏବେ ଡେଲିଭରି ଉପଲବ୍ଧ ନାହିଁ")}</strong><p>{offerWord("Browse products and prices while you wait.","उत्पाद और कीमतें देखें।","ସାମଗ୍ରୀ ଓ ଦାମ ଦେଖନ୍ତୁ।")}</p><Link href="/account/settings#delivery-address"><UiText text="Check delivery address"/> →</Link></aside>}
 {needsPin&&!products.length&&<p className="market-alert"><UiText text="Set a delivery address and pin to see products that can reach you."/><Link href="/account/settings#delivery-address"><UiText text="Set delivery location →"/></Link></p>}
 {role==="CUSTOMER"&&deliveryArea&&<small className="market-saved-area">{deliveryArea} · <Link href="/account/settings#delivery-address"><UiText text="Change →"/></Link></small>}{role==="ADMIN"&&<p><UiText text="Latest 100 products and 60 delivery-time requests. Completed purchases also appear in Orders and Partner earnings."/></p>}<div className="market-filters" id="product-filters" role="search" aria-label={t("Find homemade products")}><label><UiText text={role==="MOTHER"?"Search your products":"Search products or kitchens"}/><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={t("Sattu, chhena poda, pickles…")}/></label>{role==="CUSTOMER"?<ProductChoices category={category} choose={setCategory}/>:<label><UiText text="Category"/><select value={category} onChange={e=>setCategory(e.target.value)}><option value="ALL"><UiText text="All products"/></option><option value="SATTU"><UiText text="Sattu & breakfast"/></option><option value="SWEETS"><UiText text="Sweets"/></option><option value="PICKLES"><UiText text="Pickles"/></option><option value="OTHER"><UiText text="Other"/></option></select></label>}{role==="MOTHER"&&<label><UiText text="Listing status"/><select value={listingStatus} onChange={e=>setListingStatus(e.target.value)}><option value="ALL"><UiText text="All statuses"/></option><option value="LISTED"><UiText text="Listed for ordering"/></option><option value="UNAVAILABLE"><UiText text="Draft or unavailable"/></option></select></label>}<button type="button" className="plain-button" onClick={()=>void refresh()}><span aria-hidden="true">↻</span><span className="visually-hidden"><UiText text="Refresh"/></span></button></div>
 {role==="MOTHER"&&loaded&&<div className="market-results-tools"><p role="status">{shown.length} / {products.length} <UiText text="products shown"/></p>{filtersActive&&<button type="button" className="button button-quiet" onClick={clearProductFilters}><UiText text="Clear filters"/></button>}</div>}
 {role==="CUSTOMER"&&loaded&&shown.length>0&&<div className="pk-product-title"><h2>{filtersActive?offerWord("Matching products","खोज के परिणाम","ଖୋଜ ଫଳାଫଳ"):offerWord("Latest additions","नए उत्पाद","ନୂଆ ଉତ୍ପାଦ")}</h2><small>{shown.length}</small>{filtersActive&&<button type="button" onClick={clearProductFilters}><UiText text="Clear filters"/></button>}</div>}
 <section id="product-catalog" className="market-product-grid" aria-label="Paustik Food Store">{shown.map(p=>role==="CUSTOMER"?<CustomerProductCard item={basket[p.id]} update={item=>setBasket(prev=>{const next={...prev};if(item)next[p.id]=item;else delete next[p.id];return next})} key={p.id} product={p} defaultOpen={Boolean(initialSearch && search===initialSearch && shown.length===1)} busy={busy===p.id} problem={productProblem} onRequest={requestProduct} onOpen={()=>setProductProblem("")}/>:<article className="dashboard-card catalog-product-card" key={p.id}>
 <ProductPhoto key={p.id+p.updatedAt} product={p}/>
 <div className="catalog-product-summary">
 {role==="ADMIN"&&<span className="catalog-kitchen">{p.kitchen} · {p.city}</span>}
 <h2>{p.name}</h2>
 <p><strong>{money(p.price)}</strong> <span>/ {p.unitLabel}</span></p>
 <span className="catalog-stock"><UiText text={p.published?"Listed":"Draft"}/> · {p.stock} <UiText text="units"/></span>
 <CatalogDetail title={p.name}>{()=> <div className="catalog-detail-content">
 <ProductPhoto product={p}/><div className="catalog-detail-body">
 <strong>{money(p.price)} / {p.unitLabel}</strong>
 <p>{p.kitchen} · {p.locality}, {p.city}</p><p><UiText text={p.category.replaceAll("_"," ")}/> · <UiText text={p.diet?.toLowerCase().replaceAll("_"," ")??""}/></p>
 <p><UiText text={p.active?"Listing enabled":"Draft / listing disabled"}/> · <UiText text={p.mode==="READY"?"Ready batch":"Made to order"}/></p>
 {!p.published&&<p className="market-alert"><UiText text="Check your listing, kitchen availability and stock before accepting orders."/></p>}
 <p>{p.stock} <UiText text="units · minimum"/> {p.minQuantity} · {p.prepMinutes} <UiText text="min + travel"/></p>
 {p.description&&<p>{p.description}</p>}
 <p><strong><UiText text="Ingredients"/></strong> · {p.ingredients.join(", ")||<UiText text="Not provided"/>}</p>
 <p><strong><UiText text="Allergens"/></strong> · {p.allergens.join(", ")||<UiText text="Allergen information not provided. This does not mean allergen-free."/>}</p>
 <p>{p.storage} · <UiText text="Shelf life"/> {p.shelfLifeHours} <UiText text="hours after preparation."/></p>
 {p.readyUntil&&<p><UiText text="Prepared batch expiry:"/> {at(p.readyUntil)}</p>}
 </div></div>}</CatalogDetail>
 {role==="MOTHER"&&<button type="button" className="button button-quiet" disabled={photoBusy||busy==="product"} onClick={()=>{setPhotoInput(undefined);setEditing(p);setMode(p.mode);document.querySelector(".market-editor")?.scrollIntoView({behavior:"smooth"});}}><UiText text="Edit product"/></button>}</div></article>)}</section>{loaded&&!shown.length&&<p className="customer-empty-state"><UiText text={filtersActive?"No products match your filters.":"No products to show yet."}/><UiText text={filtersActive?"Try a different search or clear the filters.":role==="MOTHER"?"Add your first product above.":"Enabled, in-stock products from approved kitchens list directly. Check your saved delivery city if your kitchen is missing."}/></p>}

 </div>;
}

function CustomerProductCard({item,update,product:p,busy,problem,onRequest,onOpen,defaultOpen}:{
 item?:{qty:number;date:string;price:number};update:(item?:{qty:number;date:string;price:number})=>void;
 defaultOpen?: boolean;
 product:Product;busy:boolean;problem:string;onOpen:()=>void;
 onRequest:(event:FormEvent<HTMLFormElement>,product:Product,close:()=>void)=>Promise<void>;
}){
 const words=useOfferWords();
 const available=p.stock>=p.minQuantity&&p.deliveryAvailable!==false&&p.serviceable!==false;
 return <article className="dashboard-card catalog-product-card">
  <ProductPhoto key={p.id+p.updatedAt} product={p}/>
  <div className="catalog-product-summary">
   <span className="catalog-kitchen">{p.kitchen}</span>
   <h2>{p.name}</h2>
   <p><strong>{money(p.price)}</strong> <span> / {p.unitLabel}</span></p>
   {!available?<strong className="pk-only">{words("Browse only","केवल देखें","କେବଳ ଦେଖନ୍ତୁ")} · {p.city}</strong>:<span className="catalog-stock"><UiText text={p.stock>=p.minQuantity?"{count} in stock":"Sold out"} values={{count:p.stock}}/></span>}
   {item&&<small role="status">{item.qty} <UiText text="in cart"/></small>}
   <CatalogDetail title={p.name} busy={busy} onOpen={onOpen} defaultOpen={defaultOpen}>{close=><>
    <div className="catalog-detail-content">
     <ProductPhoto key={p.id+p.updatedAt} product={p}/>
     <div className="catalog-detail-body">
      <p className="catalog-kitchen">{p.kitchen} · {p.locality}, {p.city}</p>
      {p.description&&<p>{p.description}</p>}
      <dl className="catalog-facts">
       <div><dt><UiText text="Pack / unit"/></dt><dd>{p.unitLabel}</dd></div>
       <div><dt><UiText text="Diet"/></dt><dd><UiText text={p.diet.toLowerCase().replaceAll("_"," ")}/></dd></div>
       <div><dt><UiText text="Preparation"/></dt><dd><UiText text={p.mode==="READY"?"Ready batch":"Made to order"}/> · {p.prepMinutes} <UiText text="min + travel"/></dd></div>
       <div><dt><UiText text="Availability"/></dt><dd><UiText text={p.stock>=p.minQuantity?"{count} in stock":"Sold out"} values={{count:p.stock}}/></dd></div>
      </dl>
      <details className="homemade-food-details"><summary><UiText text="Ingredients, allergens & storage"/></summary>
      <p><strong><UiText text="Ingredients"/></strong> · {p.ingredients.join(", ")||<UiText text="Not provided"/>}</p>
      <p><strong><UiText text="Allergens"/></strong> · {p.allergens.join(", ")||<UiText text="Not provided"/>}</p>
      {p.allergens.length===0&&<p><UiText text="Allergen information not provided. This does not mean allergen-free."/></p>}<p>{p.storage} · <UiText text="Shelf life"/> {p.shelfLifeHours} <UiText text="hours after preparation."/></p></details>
      {p.readyUntil&&<p><UiText text="Prepared batch expiry:"/>{at(p.readyUntil)}</p>}
      {p.serviceable===false&&<p>{words("Delivery unavailable at this location.","इस पते पर डिलीवरी उपलब्ध नहीं है।","ଏହି ଠିକଣାରେ ଡେଲିଭରି ଉପଲବ୍ଧ ନାହିଁ।")}{" "}<Link href="/account/settings#delivery-address"><UiText text="Check your saved pin →"/></Link></p>}
      {p.serviceable!==false&&p.deliveryAvailable===false&&<p role="status"><UiText text="No delivery partners online. Please try later."/></p>}
     </div>
    </div>
    <form className="catalog-detail-footer" onSubmit={event=>{event.preventDefault();if(busy||!available)return;const form=new FormData(event.currentTarget);const qty=Number(form.get("quantity")),date=String(form.get("deliveryAt")||"");if(!item||item.qty!==qty||item.date!==date||item.price!==p.price){update({qty,date,price:p.price});return}void onRequest(event,p,close)}} onChange={event=>{if(item&&event.target instanceof HTMLInputElement)update()}}>
     {problem&&<p className="catalog-form-message" role="alert"><UiText text={problem}/></p>}
     <div><strong>{money(p.price)}</strong> <span> / {p.unitLabel}</span></div>
     <label><UiText text="Units"/><input name="quantity" type="number" disabled={!available||busy} min={p.minQuantity} max={Math.min(100,p.stock)} defaultValue={item?.qty??p.minQuantity} required/></label>

     {item&&<div role="status"><UiText text="In cart"/> · {item.qty} × {money(p.price)} = {money(item.qty*p.price)} <button type="button" disabled={busy} onClick={()=>update()}><UiText text="Remove"/></button></div>}
     <button type="submit" className="button" disabled={busy||!available}><UiText text={busy?"Saving…":item&&item.price===p.price?"Continue to checkout":"Add to cart"}/></button>
     <details className="market-preferred-time"><summary><UiText text="Preferred delivery time (optional)"/></summary><label><UiText text="Preferred delivery · IST"/><input name="deliveryAt" type="datetime-local" defaultValue={item?.date} disabled={!available||busy}/></label></details>
    </form>
   </>}</CatalogDetail>
  </div>
 </article>;
}

function ProductCheckout({requestId,busy,available,onConfirm,initiallyOpen=false}:{initiallyOpen?:boolean;requestId:string;busy:boolean;available:boolean;onConfirm:(quote:CheckoutQuote)=>void}) {
 const [open,setOpen]=useState(initiallyOpen);
 const review=useCheckoutQuote(open?{productRequestId:requestId,quantity:1}:null);
 return <details className="product-checkout" open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary><UiText text="Review & checkout"/> · <UiText text="Pay on delivery (UPI)"/></summary><CheckoutReview review={review}/><button type="button" className="button" disabled={busy||!available||review.savingEmails || !review.quote} onClick={()=>{if(review.quote)onConfirm(review.quote);}}><UiText text="Place product order"/></button></details>;
}
