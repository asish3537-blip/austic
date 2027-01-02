import assert from "node:assert/strict";
import test from "node:test";
import {assertReleaseQa} from "../scripts/release-qa-guard.mjs";
const direct="postgresql://fixture:fixture@ep-frosty-recipe-bb6g6uje.c-15.us-east-1.aws.neon.tech/neondb";
const pooled=direct.replace(".c-15.","-pooler.c-15.");
const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"preview/order-history-20270102",PAUSTIK_ISOLATED_QA:"1",DATABASE_URL:pooled,DATABASE_URL_UNPOOLED:direct,DIRECT_URL:direct,RAZORPAY_KEY_ID:"disabled",AUTH_SECRET:"fixture",PAUSTIK_QA_SEED_PASSWORD:"fixture",PAUSTIK_QA_ADMIN_PASSWORD:"fixture"};
test("release QA refuses production, different branches/databases and Live Mode",()=>{
 assert.doesNotThrow(()=>assertReleaseQa(env));
 assert.doesNotThrow(()=>assertReleaseQa({...env,RAZORPAY_KEY_ID:"rzp_test_fixture",RAZORPAY_KEY_SECRET:"fixture",RAZORPAY_WEBHOOK_SECRET:"fixture"}));
 assert.throws(()=>assertReleaseQa({...env,RAZORPAY_KEY_ID:"rzp_test_fixture"}));
 for(const override of [{VERCEL_ENV:"production"},{VERCEL_GIT_COMMIT_REF:"main"},{PAUSTIK_ISOLATED_QA:"0"},{DATABASE_URL:"postgresql://fixture:fixture@production.invalid/neondb"},{DIRECT_URL:pooled},{DATABASE_URL_UNPOOLED:"postgresql://fixture:fixture@production.invalid/neondb"},{RAZORPAY_KEY_ID:"rzp_live_fixture"},{AUTH_SECRET:""}])assert.throws(()=>assertReleaseQa({...env,...override}));
});
