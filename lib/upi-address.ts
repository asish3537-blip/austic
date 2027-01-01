export function parseUpi(value:string){
 let vpa=value.trim();
 if(/^upi:/i.test(vpa)){
  const url=new URL(vpa);
  if(url.protocol!=="upi:"||url.hostname!=="pay"||url.username||url.password||url.port||url.pathname||url.hash||url.searchParams.getAll("pa").length!==1)throw new Error("INVALID_UPI");
  vpa=url.searchParams.get("pa")!;
 }
 vpa=vpa.trim().toLowerCase();
 if(vpa.length>100||!/^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/.test(vpa))throw new Error("INVALID_UPI");
 return vpa;
}
export function amountQr(vpa:string,paise:number){
 if(!Number.isSafeInteger(paise)||paise<=0)throw new Error("INVALID_AMOUNT");
 return "upi://pay?"+new URLSearchParams({pa:parseUpi(vpa),am:(paise/100).toFixed(2),cu:"INR"});
}

/** Validate the manually entered address against a locally decoded QR, when provided.
 * Do not trust the amount, name, reference, or other QR parameters. */
export function confirmedUpiDestination(entered:string,decodedQr?:string){
 const vpa=parseUpi(entered);
 if(decodedQr!==undefined&&parseUpi(decodedQr)!==vpa)throw new Error("UPI_MISMATCH");
 return vpa;
}
