export function positivePayTestMode(env: Record<string,string|undefined>=process.env) {
  if(env.PAUSTIK_POSITIVE_PAY_TEST_ENABLED!=="true" || env.PAUSTIK_LOCAL_POSTGRES!=="true" ||
    env.NODE_ENV==="production" || env.VERCEL_ENV || /^rzp_live_/.test(env.RAZORPAY_KEY_ID?.trim()||"")) return false;
  try {
    const db=new URL(env.DATABASE_URL||"");
    return db.protocol==="postgresql:" && ["localhost","127.0.0.1","[::1]"].includes(db.hostname) && db.pathname==="/paustik_positive_pay_test";
  } catch { return false; }
}
