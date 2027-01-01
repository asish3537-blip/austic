import {CustomerKitchenTip} from "@/components/kitchen-tip-customer";
import {kitchenTips} from "@/lib/kitchen-tips";
import {requiresFullPlanPayment} from "@/lib/full-plan-payment";
import {WorkspaceFeedbackLink} from "@/components/workspace-feedback";
import {repeatMealLink} from "@/lib/order-actions";
import {CustomerPaySummary} from "@/components/customer-pay-summary";
import {reservationDeadline,reservationExpired} from "@/lib/meal-dispatch-day";
import { CustomerOrderDateGroup } from "@/components/customer-order-date-group";
import { groupCustomerOrdersByDate,summarizeCustomerOrderMeals } from "@/lib/customer-order-dates";
import {WorkspaceState} from "@/components/workspace-state";
import { canSkipMealDay, mealDayCutoff } from "@/lib/meal-day-cancellation";
import { processWeeklyMealDeadlines } from "@/lib/weekly-meal-deadlines";
import {snapshotFee} from "@/lib/settlement";
import {OrderGreeting} from "@/components/order-greeting";
import {isCashOrder,isFulfillableCod,isQrTrip} from "@/lib/cod";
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

export default async function CustomerOrderHistory({ searchParams,productsOnly=false }: { searchParams: Promise<{ page?: string; history?: string; plans?: string }>;productsOnly?:boolean }) {
  const checkoutReady=Boolean(razorpayConfig()&&process.env.RAZORPAY_WEBHOOK_SECRET);
  const params=await searchParams;
  const requestedPage = Number(params.page || 1);
  let page = Number.isInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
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
      [orders, subscriptions, orderCount, activeOrders] = await loadCustomerActivity(user.id, page,productsOnly);
      const lastPage = Math.max(1, Math.ceil(orderCount / 20));
      if (page > lastPage) { page = lastPage; [orders, subscriptions, orderCount, activeOrders] = await loadCustomerActivity(user.id, page,productsOnly); }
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

  const renderOrders=(list:CustomerActivity[0],history=false)=><ul className="customer-record-list">{list.map(order => <li className={history?undefined:"order-brief"} id={"order-"+order.id} key={order.id}>
            <div className="customer-record-main"><strong className="customer-order-meal-title">{order.items.map((item) => `${item.quantity} × ${item.mealName}`).join(", ") || order.kitchen.name}</strong><span>{order.kitchen.name}</span><small><UiText text="Scheduled delivery"/> · <UiDate value={order.scheduledFor.toISOString()}/> IST</small>{history?<OrderGreeting status={order.status}/>:null}</div>
            <div className="customer-record-meta">{isCashOrder(order.policySnapshot)&&!order.subscriptionId?(!["CANCELLED","FAILED"].includes(order.status)&&<div><strong><UiText text={order.paymentStatus==="CAPTURED"?"Payment confirmed":"Pay on delivery (UPI)"}/></strong>{order.paymentStatus==="PENDING"&&checkoutReady&&!isQrTrip(order.policySnapshot)&&!(isFulfillableCod(order)&&order.status==="OUT_FOR_DELIVERY"&&order.delivery?.status==="OUT_FOR_DELIVERY")&&<RazorpayPayment orderId={order.id}/>}</div>):<>{order.subscriptionId && order.paymentStatus==="CAPTURED" && !["CANCELLED","FAILED"].includes(order.status) && <strong><UiText text="Payment confirmed"/></strong>}{order.paymentStatus==="PENDING"&&!history&&!productsOnly&&!requiresFullPlanPayment(order.policySnapshot)&&reservationDeadline(order)&&<small><UiText text="Pay before"/> <UiDate value={reservationDeadline(order)!.toISOString()}/></small>}{order.paymentStatus==="PENDING"&&!requiresFullPlanPayment(order.policySnapshot)&&! ["CANCELLED","FAILED"].includes(order.status)&&<strong><UiText text="Balance due"/> {money(order.payments.filter(p=>p.status==="PENDING").reduce((sum,p)=>sum+Number(p.amount),0),order.currency)}</strong>}{(upiReceiver() || checkoutReady) && order.paymentStatus === "PENDING" && !["CANCELLED", "FAILED"].includes(order.status) && (order.subscriptionId && payablePlanIds.has(order.subscriptionId) ? <Link href={"#weekly-payment-"+order.subscriptionId}><UiText text={weeklyLabel}/></Link> : requiresFullPlanPayment(order.policySnapshot)||order.payments.some(p=>p.status==="PENDING"&&p.weeklyPaymentId) ? <p className="payment-pending"><UiText text="Weekly payment needs review. Contact support before paying again."/></p> : checkoutReady ? <RazorpayPayment orderId={order.id} /> : <UpiPayment orderId={order.id} />)}{order.paymentStatus === "PENDING" && !checkoutReady && !upiReceiver() && <p className="payment-pending"><UiText text="Online payment needs setup"/></p>}</>}<b>{money(Number(order.totalAmount), order.currency)}</b><span className={`customer-status customer-status-${order.status.toLowerCase()}`}><UiText text={order.paymentStatus==="PENDING"&&!isCashOrder(order.policySnapshot)&&order.status==="ORDER_PLACED"?(order.subscriptionId?"Reserved · payment pending":"Payment pending"):title(order.status)}/></span></div>
            <div className="customer-record-extras">{order.subscriptionId&&order.paymentStatus==="PENDING"&&! ["CANCELLED","FAILED","DELIVERED"].includes(order.status)&&<p className="payment-pending" role="status"><UiText text="Reserved only · cooking has not started. Pay before the deadline to confirm your meal."/></p>}
            {order.payments.map(p=>p.sourceRefund).filter(r=>r!==null).map((refund,i)=><div key={refund.providerRefundId??i} className="refund-status"><strong><UiText text="Original payment refund"/> · {money(refund.amountPaise/100,order.currency)}</strong><p role="status">{refund.status==="PROCESSED"?"Processed by Razorpay · check your original payment account":refund.status==="FAILED"?"Refund failed · contact Paustik support":"Refund pending · awaiting Razorpay confirmation"}</p>{refund.providerRefundId&&<small>Refund reference: {refund.providerRefundId}</small>}</div>)}
            {order.ledgerEntries.filter(entry=>entry.metadata&&typeof entry.metadata==="object"&&!Array.isArray(entry.metadata)&&entry.metadata.mode==="wallet-credit").map((entry,i)=><p className="refund-status" key={i}><UiText text="Refund credited to Paustik Pay"/> · <strong>{money(Number(entry.amount),order.currency)}</strong></p>)}
            <details className="order-tools"><summary><UiText text="Payment breakdown"/> · <UiText text="Help"/></summary><OrderCalls key={order.id+order.status} orderId={order.id} status={order.status}/> <div className="order-more"><OrderActions orderNumber={order.orderNumber} kitchenId={order.kitchen.id} mealName={order.items[0]?.mealName??""} productsOnly={productsOnly} showRepeat={order.status!=="DELIVERED"}/></div><div className="order-price-breakdown"><dl className="market-bill"><div><dt><UiText text="Food"/></dt><dd>{money(Number(order.subtotal), order.currency)}</dd></div><div><dt><UiText text="Delivery"/></dt><dd>{money(Number(order.deliveryFee), order.currency)}</dd></div>{snapshotFee(order.policySnapshot)>0&&<div><dt><UiText text="Platform fee"/></dt><dd>{money(snapshotFee(order.policySnapshot),order.currency)}</dd></div>}<div><dt><UiText text="Tax"/></dt><dd>{money(Number(order.taxAmount), order.currency)}</dd></div><div><dt><UiText text="− discount"/></dt><dd>{money(Number(order.discountAmount), order.currency)}</dd></div><div><dt><UiText text="Total"/></dt><dd>{money(Number(order.totalAmount), order.currency)}</dd></div></dl></div></details>{order.status !== "CANCELLED" && <CustomerDeliveryTracking orderId={order.id} orderNumber={order.orderNumber} initiallyOpen={false} hideReference />}{order.status === "CANCELLED" && <OrderPhotos orderId={order.id}/>}{order.status === "DELIVERED" && <div className="pk-reorder-action"><Link className="button button-small button-quiet" href={productsOnly?"/customer/marketplace":repeatMealLink(order.kitchen.id,order.items.length===1?order.items[0].mealName:"")}><span aria-hidden="true">↻</span> <UiText text={productsOnly?"Browse current products":"Order again"}/></Link><small><UiText text="Choose available meals, dates and today's prices."/></small></div>}{order.status === "DELIVERED" && <OrderFeedback orderId={order.id} initial={{ foodComment:order.ratings.find(r=>r.mealScore!==null)?.comment, deliveryComment:order.ratings.find(r=>r.deliveryScore!==null)?.comment, mealScore: order.ratings.find(r => r.mealScore !== null)?.mealScore ?? null, deliveryScore: order.ratings.find(r => r.deliveryScore !== null)?.deliveryScore ?? null }} />}</div>
            {eligibleIds.has(order.id) && <div className="plan-inline-actions">
              <CancelOrderButton orderId={order.id} orderStatus={order.status} scheduledFor={order.scheduledFor.toISOString()}
                reservation={(!order.subscriptionId||isSingleBooking(order.policySnapshot))&&order.paymentStatus==="PENDING"&&!isCashOrder(order.policySnapshot)} weekly={Boolean(order.subscriptionId)&&!isSingleBooking(order.policySnapshot)} cutoffOverride={order.weeklyPaymentDueAt?.toISOString()}/>
            </div>}
            {!productsOnly&&order.status==="DELIVERED"&&kitchenTips.configMode()!==null&&<CustomerKitchenTip orderId={order.id}/>}
            <Link className="button button-quiet" href={orderUpdatePath(order.id)}><UiText text="View order details"/> →</Link><small className="customer-order-reference"><UiText text="Order reference"/> · {order.orderNumber}</small>
          </li>)}
</ul>;
  const renderDatedOrders=(list:CustomerActivity[0],history=false)=><div className="customer-dated-orders">
    {groupCustomerOrdersByDate(list,history?"desc":"asc").map(([day,records],i)=><CustomerOrderDateGroup key={day} date={day} count={records.length} mealSummary={summarizeCustomerOrderMeals(records)} initialOpen={history&&i===0}>
      {renderOrders(records,history)}
    </CustomerOrderDateGroup>)}
  </div>;
  const groupedPlans=new Map<string,typeof activeOrders>();
  const standalone=activeOrders.filter(order=>{
    if(!order.subscriptionId)return true;
    const list=groupedPlans.get(order.subscriptionId)??[];
    list.push(order);groupedPlans.set(order.subscriptionId,list);return false;
  });
  const activityPanel=<section className="customer-compact-orders">
    {payablePlans.length>0&&<article className="customer-panel" id="weekly-payments"><h2><UiText text={weeklyLabel}/></h2>
      <p><UiText text="Pay the outstanding balance for your selected meal days in one checkout."/></p>
      {payablePlans.map(plan=><div id={"weekly-payment-"+plan.id} key={plan.id}><strong>{plan.name} · {money(plan.amount,"INR")}</strong>{plan.fullPlan&&plan.deadline&&<p><UiText text="Pay before"/> <UiDate value={plan.deadline.toISOString()}/></p>}<RazorpayPayment subscriptionId={plan.id} test={weeklyTest} fullPlan={plan.fullPlan}/></div>)}
    </article>}
    <article className="customer-panel" id="order-history" tabIndex={-1}><div className="customer-panel-heading"><h2><UiText text="Active orders"/></h2><span className="customer-count">{standalone.length+groupedPlans.size}</span><OrdersRefresh active={activeOrders.length>0}/></div>
      {!activityAvailable?<WorkspaceState kind="error" title="Orders could not load." description="Try again to load your saved orders."/>:activeOrders.length?<>{standalone.length>0&&renderDatedOrders(standalone)}
      {Array.from(groupedPlans,([id,days])=><details key={id} id={"plan-"+id} className="customer-order-archive" open={params.plans==="1"||undefined}>
        <summary>{days[0]?.kitchen.name} · <UiText text="Meal plan"/> · {days.length} · <UiText text={days.some(day=>day.paymentStatus==="PENDING")?"Reserved · payment pending":"View details"}/></summary>
        {renderDatedOrders(days)}
      </details>)}</>:<div className="compact-order-empty"><strong><UiText text="No active orders"/></strong><p><UiText text="Your new orders will appear here. Previous orders are in history below."/></p><Link className="text-link" href={productsOnly?"/customer/marketplace":"/customer/dashboard"}><UiText text={productsOnly?"Browse products":"Explore kitchens"}/> →</Link></div>}
    </article>
    <details className="customer-order-archive" id="past-orders" open={page>1||params.history==="1"}><summary><UiText text="Order history"/> · {orderCount}</summary><p><UiText text="Completed and cancelled orders"/></p>{renderDatedOrders(orders,true)}
    {orderCount>20&&<nav className="console-pagination" aria-label="Order history pages">{page>1&&<Link href={"?history=1&page="+(page-1)+"#past-orders"}><UiText text="← Newer orders"/></Link>}<span><UiText text="Page"/> {page} / {Math.ceil(orderCount/20)}</span>{page*20<orderCount&&<Link href={"?history=1&page="+(page+1)+"#past-orders"}><UiText text="Older orders →"/></Link>}</nav>}</details>
    {!productsOnly&&<details className="customer-order-archive" id="meal-plans" open={params.plans==="1" || undefined}><summary><UiText text="Your plans"/> · {subscriptions.length}</summary><article className="customer-panel">
        {!activityAvailable ? <WorkspaceState kind="error" title="We couldn’t load your meal plans right now."/> : subscriptions.length ? <ul className="customer-record-list customer-plan-list">
          {subscriptions.map(subscription => {
            const planned = eligiblePlans.get(subscription.id) ?? [];
            const pauseDays = subscription.status === "ACTIVE" && subscription.manual && !isSingleBooking(subscription.policySnapshot) ? planned : [];
            const first = pauseDays[0];
            const renewUrl = subscription.kitchenId && ["EXPIRED", "CANCELLED"].includes(subscription.status)
              ? "/customer/kitchens/"+encodeURIComponent(subscription.kitchenId)+"?mode=subscription&renew="+encodeURIComponent(subscription.id)+"#kitchen-subscription"
              : null;
            return <li key={subscription.id}>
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
      </article></details>}
  </section>;

  return <main className={"dashboard-shell customer-dashboard customer-orders-clean"+(productsOnly?" customer-product-purchases":"")}>
    <div className="dashboard-head customer-dashboard-head">
      <div><Link className="text-link" href={productsOnly?"/customer/marketplace":"/customer/dashboard"}><UiText text={productsOnly?"← Browse products":"← Discover kitchens"}/></Link><h1><UiText text={productsOnly?"Product purchases":"My orders"}/></h1></div>
    </div>
    <nav className="settings-links customer-order-nav" aria-label="Orders"><Link href="/customer/orders" aria-current={!productsOnly?"page":undefined}><UiText text="Meal orders & history"/></Link>{!productsOnly&&<Link href="/customer/orders?plans=1#meal-plans"><UiText text="Your plans"/></Link>}<Link href="/customer/purchases" aria-current={productsOnly?"page":undefined}><UiText text="Product purchases & tracking"/></Link></nav>
    {activityPanel}
    <CustomerPaySummary/>
    <p className="dashboard-banner order-service-info"><UiText text="ASAP Delivery handles your Paustik orders."/> <Link href="/asap"><UiText text="Tiffins & tracking →"/></Link></p>
<PaymentMethods/>
<CommunityScores/>
<WorkspaceFeedbackLink/>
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
