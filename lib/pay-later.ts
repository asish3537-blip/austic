// New plan enrolment is gated separately from existing one-time QR reservations.
// A switch affects new quotes only; it never disables an already authorized trip.
export const PAY_LATER_TRIP_FEE_PAISE = 500;
export const planPayLaterEnabled = () => process.env.PAUSTIK_PAY_LATER_PLANS === "1";
export function payLaterSelectionAllowed(lines:readonly {kind?:string;plan:boolean}[],planEnabled:boolean){
 return lines.length>0&&lines.every(line=>line.kind!=="product"&&(!line.plan||planEnabled));
}
export function payLaterTripFee(mode:"prepaid"|"delivery"){
 return mode==="delivery"?PAY_LATER_TRIP_FEE_PAISE:0;
}
