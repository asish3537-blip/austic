import { maskedBeneficiary, payoutReference, type BeneficiaryInput } from "./weekly-payout-policy";
export type Config={id:string;secret:string;account:string;limit:number;scope:string;enabled:boolean};
async function provider(config:Config,path:string,data?:unknown,key?:string,sender:typeof fetch=fetch){
  const res=await sender("https://api.razorpay.com/v1/"+path,{method:data?"POST":"GET",headers:{Authorization:"Basic "+Buffer.from(config.id+":"+config.secret).toString("base64"),"Content-Type":"application/json",...(key?{"X-Payout-Idempotency":key}:{})},...(data?{body:JSON.stringify(data)}:{}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8500)});
  if(!res.ok)throw new Error("PROVIDER_REVIEW"); // Never log a gateway error body or bank details.
  return res.json();
}
export async function registerBeneficiary(config:Config,user:{id:string;name:string},input:BeneficiaryInput,sender:typeof fetch=fetch){
  const contact=await provider(config,"contacts",{name:(input.kind==="BANK"?input.name:user.name).slice(0,50),type:"vendor",reference_id:payoutReference(user.id)},undefined,sender);
  if(!/^cont_[A-Za-z0-9]+$/.test(contact.id))throw new Error("PROVIDER_REVIEW");
  const account_type=input.kind==="BANK"?"bank_account":"vpa";
  const fund=await provider(config,"fund_accounts",{contact_id:contact.id,account_type,...(input.kind==="BANK"?{bank_account:{name:input.name,ifsc:input.ifsc,account_number:input.accountNumber}}:{vpa:{address:input.vpa}})},undefined,sender);
  if(!/^fa_[A-Za-z0-9]+$/.test(fund.id)||fund.contact_id!==contact.id||fund.account_type!==account_type||fund.active!==true)throw new Error("PROVIDER_REVIEW");
  return {kind:input.kind,label:maskedBeneficiary(input),providerContactId:contact.id,providerFundAccountId:fund.id,providerScope:config.scope};
}
export function payoutPayload(config:Config,row:{id:string;paise:number;fundAccountId:string;kind:string}){
  if(!config.enabled||row.paise<100||row.paise>config.limit||!Number.isSafeInteger(row.paise)||!/^fa_[A-Za-z0-9]+$/.test(row.fundAccountId)||!["BANK","UPI"].includes(row.kind))throw new Error("PAYOUT_DISABLED");
  return {account_number:config.account,fund_account_id:row.fundAccountId,amount:row.paise,currency:"INR",mode:row.kind==="UPI"?"UPI":"IMPS",purpose:"payout",queue_if_low_balance:false,reference_id:payoutReference(row.id)};
}
export async function submitProviderPayout(config:Config,row:{id:string;paise:number;fundAccountId:string;kind:string},sender:typeof fetch=fetch){
  return provider(config,"payouts",payoutPayload(config,row),row.id,sender);
}
export async function fetchProviderPayout(config:Config,id:string,sender:typeof fetch=fetch){
  if(!/^pout_[A-Za-z0-9]+$/.test(id))throw new Error("INVALID_REFERENCE");
  return provider(config,"payouts/"+id,undefined,undefined,sender);
}
export function verifyProviderPayout(remote:unknown,row:{id:string;paise:number;fundAccountId:string;providerPayoutId:string|null}){
  if(!remote||typeof remote!=="object")throw new Error("PROVIDER_REVIEW");
  const r=remote as Record<string,unknown>;
  if(typeof r.id!=="string"||!/^pout_[A-Za-z0-9]+$/.test(r.id)||r.reference_id!==payoutReference(row.id)||r.fund_account_id!==row.fundAccountId||r.currency!=="INR"||r.amount!==row.paise||(row.providerPayoutId&&r.id!==row.providerPayoutId)||typeof r.status!=="string")throw new Error("PROVIDER_REVIEW");
  return {id:r.id,status:r.status,utr:typeof r.utr==="string"&&/^[A-Za-z0-9-]{1,64}$/.test(r.utr)?r.utr:null};
}

/** Read-only access probes. No beneficiary, payout or ledger write, and no private
 * provider rows are returned to the admin browser. A successful read does not
 * establish sufficient funds or permission to execute a transfer. */
export async function checkPayoutProvider(config:Config,sender:typeof fetch=fetch){
  const paths={contacts:"contacts?count=1",fundAccounts:"fund_accounts?count=1",payoutHistory:"payouts?"+new URLSearchParams({account_number:config.account,count:"1"}).toString()};
  async function check(path:string){
    try{const data=await provider(config,path,undefined,undefined,sender);return !!data&&Array.isArray(data.items);}
    catch{return false;}
  }
  const [contacts,fundAccounts,payoutHistory]=await Promise.all([check(paths.contacts),check(paths.fundAccounts),check(paths.payoutHistory)]);
  return {contacts,fundAccounts,payoutHistory,readAccessVerified:contacts&&fundAccounts&&payoutHistory};
}
