"use client";
import {UiDate,UiText} from "./ui-language";
import {TipSplit} from "./kitchen-tip-customer";
import {tipMoney,tipPaymentLabel,tipPayoutLabel} from "@/lib/kitchen-tip-policy";
import "./kitchen-tip.css";
import type {kitchenTips} from "@/lib/kitchen-tips";
export function KitchenTipReceipt({receipt:r,partner}:{receipt:Awaited<ReturnType<typeof kitchenTips.getReceipt>>;partner:boolean}){
 return <main className="dashboard-shell pk-tip-receipt"><h1>PAUSTIK · <UiText text="Tip receipt"/></h1>{r.mode==="test"&&<p className="pk-tip-test"><UiText text="Test mode · no real money"/></p>}
 <p>{r.kitchenName} · {r.orderNumber}</p><p><UiText text="Optional tip"/> · {r.capturedAt&&<UiDate value={r.capturedAt}/>}</p>
 <TipSplit {...r}/><p><strong><UiText text={tipPaymentLabel(r)}/></strong></p>
 <dl className="pk-tip-split"><div><dt><UiText text="Tip payment reference"/></dt><dd>{r.providerPaymentId??"—"}</dd></div>{r.refundedPaise>0&&<><div><dt><UiText text="Tip refunded"/></dt><dd>{tipMoney(r.refundedPaise)}</dd></div>{r.providerRefundId&&<div><dt><UiText text="Refund reference"/></dt><dd>{r.providerRefundId}</dd></div>}</>}</dl>
 {r.paymentStatus==="REFUNDED"&&<p><UiText text="Tip refund processed to original payment method"/></p>}
 {partner&&<><h2><UiText text={tipPayoutLabel(r.payoutStatus)}/></h2>{r.maskedVpa&&<p><UiText text="UPI ID"/>: {r.maskedVpa}</p>}{r.receipts.map(b=><dl key={b.reference} className="pk-tip-split"><div><dt><UiText text="Bank reference"/> · {b.kind}</dt><dd>{b.reference}</dd></div><div><dt><UiText text="Mother Kitchen share"/></dt><dd>{tipMoney(b.amountPaise)}</dd></div><div><dt><UiText text="Date"/></dt><dd><UiDate value={b.createdAt}/></dd></div></dl>)}</>}
 <p><UiText text="Tip payment is separate from your meal bill."/></p><button type="button" className="button pk-tip-no-print" onClick={()=>window.print()}><UiText text="Print receipt"/></button>
 </main>;
}
