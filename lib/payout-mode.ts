// A simulated payout must never settle earnings on the production ledger.
export function allowedPayoutKey(id:string, env:Record<string,string|undefined>){
  if(/^rzp_live_[A-Za-z0-9]+$/.test(id)){
    return env.VERCEL_ENV==="production" && env.RAZORPAYX_TEST_MODE!=="true";
  }
  if(!/^rzp_test_[A-Za-z0-9]+$/.test(id)||env.RAZORPAYX_TEST_MODE!=="true"||
     env.VERCEL_ENV==="production"||env.RAZORPAY_KEY_ID?.startsWith("rzp_live_"))return false;
  try{
    const db=new URL(env.DATABASE_URL??"");
    return !env.VERCEL_ENV && env.PAUSTIK_LOCAL_POSTGRES==="true" &&
      ["localhost","127.0.0.1","[::1]"].includes(db.hostname) && db.pathname.endsWith("_test");
  }catch{return false;}
}

// Live transfers are opt-in only after operations verifies the fixed egress
// allowlist and configures a dedicated webhook secret. Reconciliation stays
// available while transfers are disabled. Local isolated tests keep their gate.
export function payoutTransferEnabled(env:Record<string,string|undefined>){
  if(env.RAZORPAYX_PAYOUTS_ENABLED!=="true")return false;
  if(env.VERCEL_ENV==="production"){
    return env.RAZORPAYX_IP_ALLOWLIST_VERIFIED==="true" &&
      (env.RAZORPAYX_WEBHOOK_SECRET?.trim().length??0)>=16 &&
      env.RAZORPAYX_TEST_MODE!=="true";
  }
  return env.RAZORPAYX_TEST_MODE==="true";
}
