import {CustomerKitchenTip} from "@/components/kitchen-tip-customer";
import {kitchenTips} from "@/lib/kitchen-tips";
import {requiresFullPlanPayment} from "@/lib/full-plan-payment";
import {WorkspaceFeedbackLink} from "@/components/workspace-feedback";
import {repeatMealLink} from "@/lib/order-actions";
import {CustomerPaySummary} from "@/components/customer-pay-summary";
import {reservationDeadline,reservationExpired} from "@/lib/meal-dispatch-day";
import { OrderLinks,OrderSummary } from "./order-browse";
import {OrderAnchor} from "./order-anchor";
import {historyFilter,paymentFilter,matchesCustomerPayment,isPayLaterPending,orderPageSize,groupOrderDays,groupedOrderCount,groupStatus} from "@/lib/order-view";
import {WorkspaceState} from "@/components/workspace-state";
import { canSkipMealDay, mealDayCutoff } from "@/lib/meal-day-cancellation";
import { processWeeklyMealDeadlines } from "@/lib/weekly-meal-deadlines";
import {snapshotFee} from "@/lib/settlement";
import {OrderGreeting} from "@/components/order-greeting";
import {summarizeCustomerOrderMeals} from "@/lib/customer-order-dates";
import {isCashOrder,isFulfillableCod,isQrTrip} from "@/lib/cod";
import {isQrAdvancePriceLocked,isQrAdvanceWindow,qrAdvanceWaiver,qrCollectionFeePaise} from "@/lib/pay-later";
import { OrderCalls } from "@/components/order-calls";
import {OrderActions} from "@/components/order-actions";
import { PaymentMethods } from "@/components/payment-methods";
import { expireOverdueOrders } from "@/lib/overdue-orders";
import { OrdersRefresh } from "@/components/orders-refresh";
import { UiText,UiDate } from "@/components/ui-language";
import { razorpayConfig } from "@/lib/razorpay";
import { weeklyCheckoutAvailable, weeklyCheckoutMode } from "@/lib/weekly-payment";
import { RazorpayPayment } from "@/components/razorpay-payment";
import { UpiPayment } from "@/components/upi-payment";
import { upiReceiver } from "@/lib/upi";
import Link from "next/link";
import {orderUpdatePath} from "@/lib/notification-target";
import { isLocalAuthMode } from "@/lib/local-auth-mode";
import { requireRole } from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {loadCustomerActivity} from "@/lib/customer-activity";
import { CancelOrderButton, CustomerDeliveryTracking } from "@/components/customer-marketplace-controls";


import { OrderFeedback } from "@/components/order-feedback";
import {OrderPhotos} from "@/components/order-photos";

function date(value:Date){return <UiDate value={value.toISOString()} dateOnly/>;}

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: currency.trim(), maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency.trim()} ${value.toFixed(2)}`;
  }
}

function title(value: string) {
  return value.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default async function CustomerOrderHistory({ searchParams,productsOnly=false }: { searchParams: Promise<{ page?: string; history?: string; plans?: string; paid?:string; status?:string }>;productsOnly?:boolean }) {
  const checkoutReady=Boolean(razorpayConfig()&&process.env.RAZORPAY_WEBHOOK_SECRET);
  const params=await searchParams;
  const requestedPage = Number(params.page || 1);
  let page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const plans=!productsOnly&&params.plans==="1";
  const history=!plans&&(params.history==="1"||page>1);
  const filter=history?historyFilter(params.status):"all";
  const paid=paymentFilter(params.paid);
  const base=productsOnly?"/customer/purchases":"/customer/orders";
  const past=(status:string,n=1)=>base+"?history=1&status="+status+"&page="+n;
  const user = await requireRole("CUSTOMER");
  const weeklyReady=weeklyCheckoutAvailable(user.email);
  const weeklyTest=weeklyCheckoutMode()==="test";
  const weeklyLabel=weeklyTest?"Weekly payment · Test":"Weekly payment";
  type CustomerActivity = Awaited<ReturnType<typeof loadCustomerActivity>>;
  let orders: CustomerActivity[0] = [];
  let activeOrders: CustomerActivity[3] = [];
  let subscriptions: CustomerActivity[1] = [];
  let activityAvailable = true;
  let orderCount = 0;

  if (!isLocalAuthMode()) {
    try {
      await processWeeklyMealDeadlines(new Date(), user.id);
      await expireOverdueOrders(user.id);
      [orders, subscriptions, orderCount, activeOrders] = await loadCustomerActivity(user.id, page,productsOnly,filter,history);
      const lastPage = Math.max(1, Math.ceil(orderCount / orderPageSize));
      if (page > lastPage) { page = lastPage; [orders, subscriptions, orderCount, activeOrders] = await loadCustomerActivity(user.id, page,productsOnly,filter,history); }
    } catch (error) {
      activityAvailable = false;
      console.error("Paustik customer activity could not be loaded.", error instanceof Error ? error.name : "unknown error");
    }
  }

  const payablePlans=weeklyReady?subscriptions.flatMap(plan=>{
    const meals=activeOrders.filter(order=>order.subscriptionId===plan.id&&order.orderNumber.startsWith("TEST-LIFE-")===weeklyTest&&order.paymentStatus==="PENDING"&&!reservationExpired(order)&&!isCashOrder(order.policySnapshot));
    return (!requiresFullPlanPayment(plan.policySnapshot)||meals.length===plan.mealPlan.mealCount)&&plan.status==="ACTIVE"&&(meals.length>=2 || meals.some(order=>order.payments.some(payment=>payment.status==="PENDING"&&payment.weeklyPaymentId)))&&meals.every(order=>order.payments.length===1&&!order.payments[0].idempotencyKey&&order.payments[0].amount.gt(0)&&order.payments[0].amount.lte(order.totalAmount))
      ? [{id:plan.id,name:plan.mealPlan.name,deadline:reservationDeadline(meals[0]),fullPlan:requiresFullPlanPayment(plan.policySnapshot),amount:meals.reduce((sum,order)=>sum+Math.round(Number(order.payments[0].amount)*100),0)/100}]
      : [];
  }):[];
  const payablePlanIds = new Set(payablePlans.map(plan => plan.id));
  const now = new Date();
  const eligibleDays = activeOrders.filter(order =>
    canSkipMealDay(order.status, mealDayCutoff(order.scheduledFor, order.weeklyPaymentDueAt), now)
  );
  const eligibleIds = new Set(eligibleDays.map(order=>order.id));
  const eligiblePlans = new Map<string, typeof eligibleDays>();
  for (const order of eligibleDays) {
    if (!order.subscriptionId) continue;
    const days = eligiblePlans.get(order.subscriptionId) ?? [];
    days.push(order);
    eligiblePlans.set(order.subscriptionId, days);
  }

  function advanceAmount(order:CustomerActivity[0][number]){
    if(!checkoutReady||!isFulfillableCod(order)||!isQrAdvanceWindow(order.status)||order.paymentStatus!=="PENDING")return 0;
    const pending=order.payments.filter(p=>p.status==="PENDING");
    if(pending.length!==1)return 0;
    const p=pending[0],due=Math.round(Number(p.amount)*100);
    const waiver=qrAdvanceWaiver({snapshot:order.policySnapshot,status:order.status,paymentStatus:order.paymentStatus,totalPaise:Math.round(Number(order.totalAmount)*100),duePaise:due,payment:p});
    return waiver?due-waiver:isQrAdvancePriceLocked(order.policySnapshot)&&p.provider==="razorpay"&&p.idempotencyKey?due:0;
  }
  const renderOrders=(list:CustomerActivity[0],history=false,grouped=false)=><ul className="customer-record-list">{list.map(order => <li className={history?undefined:"order-brief"} id={grouped?"order-"+order.id:undefined} key={order.id}>
            <div className="customer-record-main"><strong className="customer-order-meal-title">{order.items.map((item) => `${item.quantity} × ${item.mealName}`).join(", ") || order.kitchen.name}</strong><span>{order.kitchen.name}</span><small><UiText text="Scheduled delivery"/> · <UiDate value={order.scheduledFor.toISOString()}/> IST</small>{history?<OrderGreeting status={order.status}/>:null}</div>
            <div className="customer-record-meta">{isCashOrder(order.policySnapshot)?(!["CANCELLED","FAILED"].includes(order.status)&&<div><strong><UiText text={order.paymentStatus==="CAPTURED"?"Payment confirmed":isPayLaterPending(order)?"Pay later":"Payment pending"}/></strong>{order.paymentStatus==="PENDING"&&checkoutReady&&!isQrTrip(order.policySnapshot)&&!(isFulfillableCod(order)&&order.status==="OUT_FOR_DELIVERY"&&order.delivery?.status==="OUT_FOR_DELIVERY")&&<RazorpayPayment orderId={order.id}/>}{advanceAmount(order)>0&&<><small><UiText text="Pay online before pickup · no QR fee"/> · {money(advanceAmount(order)/100,order.currency)}</small><RazorpayPayment orderId={order.id} expectedPaise={advanceAmount(order)}/></>}</div>):<>{order.subscriptionId && order.paymentStatus==="CAPTURED" && !["CANCELLED","FAILED"].includes(order.status) && <strong><UiText text="Payment confirmed"/></strong>}{order.paymentStatus==="PENDING"&&!history&&!productsOnly&&!requiresFullPlanPayment(order.policySnapshot)&&reservationDeadline(order)&&<small><UiText text="Pay before"/> <UiDate value={reservationDeadline(order)!.toISOString()}/></small>}{order.paymentStatus==="PENDING"&&!requiresFullPlanPayment(order.policySnapshot)&&! ["CANCELLED","FAILED"].includes(order.status)&&<strong><UiText text="Balance due"/> {money(order.payments.filter(p=>p.status==="PENDING").reduce((sum,p)=>sum+Number(p.amount),0),order.currency)}</strong>}{(upiReceiver() || checkoutReady) && order.paymentStatus === "PENDING" && !["CANCELLED", "FAILED"].includes(order.status) && (order.subscriptionId && payablePlanIds.has(order.subscriptionId) ? <Link href={"#weekly-payment-"+order.subscriptionId}><UiText text={weeklyLabel}/></Link> : requiresFullPlanPayment(order.policySnapshot)||order.payments.some(p=>p.status==="PENDING"&&p.weeklyPaymentId) ? <p className="payment-pending"><UiText text="Weekly payment needs review. Contact support before paying again."/></p> : checkoutReady ? <RazorpayPayment orderId={order.id} /> : <UpiPayment orderId={order.id} />)}{order.paymentStatus === "PENDING" && !checkoutReady && !upiReceiver() && <p className="payment-pending"><UiText text="Online payment needs setup"/></p>}</>}<b>{money(Number(order.totalAmount), order.currency)}</b><span className={`customer-status customer-status-${order.status.toLowerCase()}`}><UiText text={order.paymentStatus==="PENDING"&&!isCashOrder(order.policySnapshot)&&order.status==="ORDER_PLACED"?(order.subscriptionId?"Reserved · payment pending":"Payment pending"):title(order.status)}/></span></div>
            <div className="customer-record-extras">{order.subscriptionId&&order.paymentStatus==="PENDING"&&!isCashOrder(order.policySnapshot)&&! ["CANCELLED","FAILED","DELIVERED"].includes(order.status)&&<p className="payment-pending" role="status"><UiText text="Reserved only · cooking has not started. Pay before the deadline to confirm your meal."/></p>}
            {order.payments.map(p=>p.sourceRefund).filter(r=>r!==null).map((refund,i)=><div key={refund.providerRefundId??i} className="refund-status"><strong><UiText text="Original payment refund"/> · {money(refund.amountPaise/100,order.currency)}</strong><p role="status">{refund.status==="PROCESSED"?"Processed by Razorpay · check your original payment account":refund.status==="FAILED"?"Refund failed · contact Paustik support":"Refund pending · awaiting Razorpay confirmation"}</p>{refund.providerRefundId&&<small>Refund reference: {refund.providerRefundId}</small>}</div>)}
            {order.ledgerEntries.filter(entry=>entry.metadata&&typeof entry.metadata==="object"&&!Array.isArray(entry.metadata)&&entry.metadata.mode==="wallet-credit").map((entry,i)=><p className="refund-status" key={i}><UiText text="Refund credited to Paustik Pay"/> · <strong>{money(Number(entry.amount),order.currency)}</strong></p>)}
            <details className="order-tools"><summary><UiText text="Payment breakdown"/> · <UiText text="Help"/></summary><OrderCalls key={order.id+order.status} orderId={order.id} status={order.status}/> <div className="order-more"><OrderActions orderNumber={order.orderNumber} kitchenId={order.kitchen.id} mealName={order.items[0]?.mealName??""} productsOnly={productsOnly} showRepeat={!history}/></div><div className="order-price-breakdown"><dl className="market-bill"><div><dt><UiText text="Food"/></dt><dd>{money(Number(order.subtotal), order.currency)}</dd></div><div><dt><UiText text="Delivery"/></dt><dd>{money(Number(order.deliveryFee), order.currency)}</dd></div>{snapshotFee(order.policySnapshot)>0&&<div><dt><UiText text="Platform fee"/></dt><dd>{money(snapshotFee(order.policySnapshot),order.currency)}</dd></div>}{qrCollectionFeePaise(order.policySnapshot)>0&&<div><dt><UiText text="Pay later fee"/></dt><dd>{money(qrCollectionFeePaise(order.policySnapshot)/100,order.currency)}</dd></div>}<div><dt><UiText text="Tax"/></dt><dd>{money(Number(order.taxAmount), order.currency)}</dd></div><div><dt><UiText text="− discount"/></dt><dd>{money(Number(order.discountAmount), order.currency)}</dd></div><div><dt><UiText text="Total"/></dt><dd>{money(Number(order.totalAmount), order.currency)}</dd></div></dl></div></details>{order.status !== "CANCELLED" && <CustomerDeliveryTracking orderId={order.id} orderNumber={order.orderNumber} initiallyOpen={false} hideReference />}{order.status === "CANCELLED" && <OrderPhotos orderId={order.id}/>}{order.status === "DELIVERED" && <OrderFeedback orderId={order.id} initial={{ foodComment:order.ratings.find(r=>r.mealScore!==null)?.comment, deliveryComment:order.ratings.find(r=>r.deliveryScore!==null)?.comment, mealScore: order.ratings.find(r => r.mealScore !== null)?.mealScore ?? null, deliveryScore: order.ratings.find(r => r.deliveryScore !== null)?.deliveryScore ?? null }} />}</div>
            {eligibleIds.has(order.id) && <div className="plan-inline-actions">
              <CancelOrderButton orderId={order.id} orderStatus={order.status} scheduledFor={order.scheduledFor.toISOString()}
                reservation={(!order.subscriptionId||isSingleBooking(order.policySnapshot))&&order.paymentStatus==="PENDING"&&!isCashOrder(order.policySnapshot)} weekly={Boolean(order.subscriptionId)&&!isSingleBooking(order.policySnapshot)} cutoffOverride={order.weeklyPaymentDueAt?.toISOString()}/>
            </div>}
            {!productsOnly&&order.status==="DELIVERED"&&kitchenTips.configMode()!==null&&<CustomerKitchenTip orderId={order.id}/>}
            <Link className="button button-quiet" href={orderUpdatePath(order.id)}><UiText text="View order details"/> →</Link><small className="customer-order-reference"><UiText text="Order reference"/> · {order.orderNumber}</small>
          </li>)}
</ul>;
  const groups=groupOrderDays(history?orders:activeOrders).filter(group=>history||group.days.some(o=>matchesCustomerPayment(o,paid)));
  const visible=groups.flatMap(group=>group.days);
  const pages=Math.max(1,Math.ceil(orderCount/orderPageSize));
  return <main className={"dashboard-shell customer-dashboard customer-orders-clean pk-order-page"+(productsOnly?" customer-product-purchases":"")}>
    <div className="pk-order-heading" id={plans?undefined:history?"past-orders":"order-history"}>
      <h1><UiText text="My orders"/></h1><OrdersRefresh active={activeOrders.length>0}/>
    </div>
    <OrderLinks label="Orders" links={[
      {name:"Meals",href:"/customer/orders",selected:!productsOnly&&!plans},
      {name:"Your plans",href:"/customer/orders?plans=1#meal-plans",selected:plans},
      {name:"Products",href:"/customer/purchases",selected:productsOnly}
    ]}/>
    <section className="customer-compact-orders">
    {plans?<article className="customer-panel" id="meal-plans">

        {!activityAvailable ? <WorkspaceState kind="error" title="We couldn’t load your meal plans right now."/> : subscriptions.length ? <ul className="customer-record-list customer-plan-list">
          {subscriptions.map(subscription => {
            const planned = eligiblePlans.get(subscription.id) ?? [];
            const pauseDays = subscription.status === "ACTIVE" && subscription.manual && !isSingleBooking(subscription.policySnapshot) ? planned : [];
            const first = pauseDays[0];
            const renewUrl = subscription.kitchenId && ["EXPIRED", "CANCELLED"].includes(subscription.status)
              ? "/customer/kitchens/"+encodeURIComponent(subscription.kitchenId)+"?mode=subscription&renew="+encodeURIComponent(subscription.id)+"#kitchen-subscription"
              : null;
            return <li key={subscription.id} id={"plan-"+subscription.id}>
            <div className="customer-record-main"><strong>{subscription.mealPlan.name}</strong><span>{title(subscription.mealPlan.cadence)} · {subscription.mealPlan.mealCount} <UiText text="meals"/></span><small><UiText text="Started"/> {date(subscription.startsAt)}{subscription.endsAt&&<> · <UiText text="Ends"/> {date(subscription.endsAt)}</>}{subscription.nextRenewalAt&&<> · <UiText text="Next renewal"/> {date(subscription.nextRenewalAt)}</>}</small></div>
            <div className="customer-record-meta"><b>{money(Number(subscription.mealPlan.price), subscription.mealPlan.currency)}</b><span className={`customer-status customer-status-${subscription.status.toLowerCase()}`}>{title(subscription.status)}</span></div>
            {(first||renewUrl)&&<div className="plan-inline-actions">
              {renewUrl && <Link className="button button-small button-quiet" href={renewUrl}><UiText text="Renew plan"/> →</Link>}
              {first && <><small><UiText text="{count} eligible meal days" values={{count:pauseDays.length}}/></small>
                <CancelOrderButton orderId={first.id} orderStatus={first.status} scheduledFor={first.scheduledFor.toISOString()}
                  cutoffOverride={new Date(Math.min(...pauseDays.map(day => mealDayCutoff(day.scheduledFor, day.weeklyPaymentDueAt).getTime()))).toISOString()}
                  fullSubscription={pauseDays.length===subscription.mealPlan.mealCount&&pauseDays.every(day=>day.subscriptionId===subscription.id)} pauseOrderIds={pauseDays.map(day=>day.id)}/>
              </>}
            </div>}
          </li>;})}
        </ul> : <div className="customer-empty-state"><span className="card-icon" aria-hidden="true">☷</span><strong><UiText text="No meal plan yet"/></strong><span><UiText text="When you choose a plan through the live marketplace, its status and renewal details will appear here."/></span><Link className="text-link" href="/customer/dashboard#customer-discover"><UiText text="Find a kitchen"/><span aria-hidden="true">→</span></Link></div>}
      </article>:<>
    <OrderLinks label="Order activity" links={[
      {name:"Active orders",count:groupedOrderCount(activeOrders,"all"),href:base,selected:!history},
      {name:"Order history",href:past("all"),selected:history}
    ]}/>
    {history?<OrderLinks compact label="Order status" links={[
      {name:"All",count:filter==="all"?orderCount:undefined,href:past("all"),selected:filter==="all"},
      {name:"Delivered",count:filter==="delivered"?orderCount:undefined,href:past("delivered"),selected:filter==="delivered"},
      {name:"Cancelled",count:filter==="cancelled"?orderCount:undefined,href:past("cancelled"),selected:filter==="cancelled"}
    ]}/>:<OrderLinks compact label="Payment status" links={([
      ["all","All"],["paid","Paid"],["unpaid","Payment pending"],["delivery","Pay later"]
    ] as const).map(([value,name])=>({name,count:groupedOrderCount(activeOrders,value),href:base+"?paid="+value,selected:paid===value}))}/>}
    </>}
    {!history&&(paid==="all"||paid==="unpaid")&&payablePlans.length>0&&<article className="customer-panel" id="weekly-payments"><h2><UiText text={weeklyLabel}/></h2>
      <p><UiText text="Pay the outstanding balance for your selected meal days in one checkout."/></p>
      {payablePlans.map(plan=><div id={"weekly-payment-"+plan.id} key={plan.id}><strong>{plan.name} · {money(plan.amount,"INR")}</strong>{plan.fullPlan&&plan.deadline&&<p><UiText text="Pay before"/> <UiDate value={plan.deadline.toISOString()}/></p>}<RazorpayPayment subscriptionId={plan.id} test={weeklyTest} fullPlan={plan.fullPlan}/></div>)}
    </article>}
    {!plans&&(!activityAvailable?<WorkspaceState kind="error" title="Orders could not load." description="Try again to load your saved orders."/>:<>
      <OrderAnchor/>
      <div className="pk-order-feed">
       {groups.map(({key,days})=>{
        const order=days[0]!;
        const plan=Boolean(order.subscriptionId);
        const payment=groupStatus(days.map(day=>isPayLaterPending(day)?"PAY_LATER":day.paymentStatus));
        const status=groupStatus(days.map(day=>day.status));
        const tone=history?(status==="DELIVERED"?"green":status==="MIXED"?"amber":"red"):payment==="CAPTURED"?"green":"amber";
        const kitchenNames=[...new Set(days.map(day=>day.kitchen.name))].join(" · ");
        const meal=plan?<><UiText text="{count} scheduled deliveries" values={{count:days.length}}/> · {summarizeCustomerOrderMeals(days)}</>:summarizeCustomerOrderMeals(days)||order.kitchen.name;
        const total=days.reduce((sum,day)=>sum+Math.round(Number(day.totalAmount)*100),0)/100;
        const sameKitchen=days.every(day=>day.kitchen.id===order.kitchen.id);
        const repeat=productsOnly?"/customer/marketplace":plan&&sameKitchen?"/customer/kitchens/"+encodeURIComponent(order.kitchen.id)+"?mode=subscription#kitchen-subscription":
          plan?"/customer/dashboard":repeatMealLink(order.kitchen.id,order.items.length===1?order.items[0].mealName:"");
        return <article className="pk-order-tile" key={key} id={key} data-tone={tone}>
         <details>
          <OrderSummary history={history} status={status} paymentStatus={payment} meal={meal}
           kitchen={kitchenNames} date={(history&&!plan&&order.status==="DELIVERED"&&order.delivery?.deliveredAt||order.scheduledFor).toISOString()} endDate={days.length>1?days[days.length-1].scheduledFor.toISOString():undefined} amount={money(total,order.currency)} plan={plan}/>
          {renderOrders(days,history,plan)}
         </details>
         {history&&<Link className="pk-order-repeat" prefetch={false} href={repeat}><span aria-hidden="true">↻ </span><UiText text={productsOnly?"Browse current products":"Order again"}/></Link>}
        </article>;
       })}
      </div>
      {!visible.length&&<div className="pk-order-empty" role="status"><UiText text={!history&&!activeOrders.length?"No active orders":"No matching orders"}/></div>}
      {history&&pages>1&&<nav className="pk-order-pager" aria-label="Order history pages">
       {page>1&&<Link prefetch={false} href={past(filter,page-1)}><UiText text="← Newer orders"/></Link>}
       <span><UiText text="Page"/> {page} / {pages}</span>
       {page<pages&&<Link prefetch={false} href={past(filter,page+1)}><UiText text="Older orders →"/></Link>}
      </nav>}
    </>)}
    </section>
    <Link className="text-link" href={productsOnly?"/customer/marketplace":"/customer/dashboard"}><UiText text={productsOnly?"← Browse products":"← Discover kitchens"}/></Link>
    <details className="pk-order-more"><summary><UiText text="Payments & help"/></summary>
    <CustomerPaySummary/>
    <p className="dashboard-banner order-service-info"><UiText text="ASAP Delivery handles your Paustik orders."/> <Link href="/asap"><UiText text="Tiffins & tracking →"/></Link></p>
<PaymentMethods/>
<CommunityScores/>
<WorkspaceFeedbackLink/>
    </details>
  </main>;
}

async function CommunityScores(){
 const scores=await prisma.rating.aggregate({
   where:{order:{status:"DELIVERED",orderNumber:{not:{startsWith:"TEST-LIFE-"}}}},
   _avg:{mealScore:true,deliveryScore:true},_count:{mealScore:true,deliveryScore:true}
 });
 if(!scores._count.mealScore&&!scores._count.deliveryScore)return null;
 return <section className="dashboard-card"><h2>Customer ratings across Paustik</h2>
 {scores._avg.mealScore!=null && <p>Food · {scores._avg.mealScore.toFixed(1)}/5 ({scores._count.mealScore})</p>}
 {scores._avg.deliveryScore!=null && <p>Delivery · {scores._avg.deliveryScore.toFixed(1)}/5 ({scores._count.deliveryScore})</p>}
 </section>;
}

function isSingleBooking(snapshot:unknown){return !!snapshot&&typeof snapshot==="object"&&"includesMealPlan" in snapshot&&snapshot.includesMealPlan===false;}
