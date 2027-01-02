// Intentionally restricted to the existing, separate Paustik Free QA project.
// Never apply migrations or seed the synthetic fixture against production.
export function assertReleaseQa(env=process.env) {
  if (env.VERCEL_ENV !== "preview" ||
      env.VERCEL_GIT_COMMIT_REF !== "preview/order-history-20270102" ||
      env.PAUSTIK_ISOLATED_QA !== "1") throw Error("Release QA environment is not authorized.");
  const host="ep-frosty-recipe-bb6g6uje.c-15.us-east-1.aws.neon.tech";
  const pooled=host.replace(".c-15.","-pooler.c-15.");
  for (const key of ["DATABASE_URL","DATABASE_URL_UNPOOLED","DIRECT_URL"]) {
    const url=new URL(env[key] ?? "");
    if (url.protocol!=="postgresql:" || url.pathname!=="/neondb" ||
        (key==="DATABASE_URL" ? ![host,pooled].includes(url.hostname) : url.hostname!==host))
      throw Error("Release QA database isolation check failed.");
  }
  if (env.RAZORPAY_KEY_ID!=="disabled" && !/^rzp_test_[A-Za-z0-9]+$/.test(env.RAZORPAY_KEY_ID??""))
    throw Error("Release QA requires disabled or Test Mode payment credentials.");
  if (env.RAZORPAY_KEY_ID!=="disabled" &&
      (!env.RAZORPAY_KEY_SECRET || env.RAZORPAY_KEY_SECRET==="disabled" ||
       !env.RAZORPAY_WEBHOOK_SECRET || env.RAZORPAY_WEBHOOK_SECRET==="disabled"))
    throw Error("Release QA requires complete Test Mode credentials.");
  if (!env.AUTH_SECRET || !env.PAUSTIK_QA_SEED_PASSWORD || !env.PAUSTIK_QA_ADMIN_PASSWORD)
    throw Error("Release QA secrets are missing.");
}
