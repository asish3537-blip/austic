// Read-only provider access check. No database connection or beneficiary writes.
import {pathToFileURL} from "node:url";
export async function checkSandbox(env,send=fetch){
  const {RAZORPAYX_KEY_ID:id,RAZORPAYX_KEY_SECRET:secret,RAZORPAYX_ACCOUNT_NUMBER:account}=env;
  if(!/^rzp_test_[A-Za-z0-9]+$/.test(id??"")||!secret?.trim()||
    !/^[0-9A-Za-z]{6,40}$/.test(account??"")||env.VERCEL_ENV||
    env.RAZORPAYX_TEST_MODE!=="true"||env.RAZORPAYX_PAYOUTS_ENABLED==="true")
    throw Error("Isolated test credentials required with transfers disabled");
  for(const endpoint of ["contacts","fund_accounts","payouts"]){
    const url=new URL("https://api.razorpay.com/v1/"+endpoint);
    url.searchParams.set("count","1");
    if(endpoint==="payouts")url.searchParams.set("account_number",account);
    try{
      const res=await send(url,{method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000),
        headers:{Authorization:"Basic "+Buffer.from(id+":"+secret).toString("base64")}});
      if(!res.ok||!Array.isArray((await res.json()).items))throw Error();
    }catch{throw Error(endpoint+" test access could not be verified");}
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{await checkSandbox(process.env);console.log("Test contacts, fund accounts and payout history readable. No transfer initiated.");}
  catch(error){console.error(error.message);process.exitCode=1;}
}
