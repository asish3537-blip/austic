import {payLaterTripFee} from "./pay-later";
import {allocateCartPaise,quoteMealRequest} from "./combined-cart-pricing";

// Illustrative only. No invoice, payment intent, wallet mutation or receipt.
// Only qualified restaurant-service lines. Exclude unclassified Pantry goods.
export function previewMealBill(lines:Parameters<typeof quoteMealRequest>[0],
 options:Parameters<typeof quoteMealRequest>[1],mode:"prepaid"|"delivery",showGst:boolean){
 const quote=quoteMealRequest(lines,options);
 const bases=quote.groups.map(g=>g.foodPaise-(options.discount?.basis==="food"?g.discountPaise:0));
 const base=bases.reduce((a,b)=>a+b,0);
 const gstPaise=showGst?Math.round(base/20):0;
 const taxes=allocateCartPaise(gstPaise,bases);
 const extra=payLaterTripFee(mode);
 const trips=quote.groups.map((g,i)=>({
   key:g.key,slot:g.scheduledFor,gstPaise:taxes[i],collectionFeePaise:extra,
   duePaise:g.amountDuePaise+taxes[i]+extra
 }));
 const collectionFeePaise=extra*trips.length;
 const totalPaise=quote.totalPaise+gstPaise+collectionFeePaise;
 const duePaise=totalPaise-quote.walletAppliedPaise;
 if(!Number.isSafeInteger(duePaise)||trips.reduce((s,t)=>s+t.duePaise,0)!==duePaise)throw Error("Review trip totals");
 return {mode,trips,foodPaise:quote.subtotalPaise,deliveryPaise:quote.deliveryPaise,
   platformPaise:quote.platformPaise,walletPaise:quote.walletAppliedPaise,discountPaise:quote.discountPaise,
   gstPaise,collectionFeePaise,totalPaise,duePaise};
}
