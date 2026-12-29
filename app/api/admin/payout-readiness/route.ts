import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {rejectCrossOrigin} from "@/lib/http";
import {payoutConfig,payoutReadiness} from "@/lib/razorpayx";
import {checkPayoutProvider} from "@/lib/razorpayx-protocol";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};

// Explicit admin action initiates only GETs against RazorpayX. Do not expose
// provider objects, balances, credentials or account identifiers in the response.
export async function POST(request:Request){
  const blocked=rejectCrossOrigin(request);if(blocked)return blocked;
  const admin=await getCurrentUser();
  if(!admin||admin.role!=="ADMIN"||admin.status!=="ACTIVE")return NextResponse.json({error:"Active admin access required."},{status:403,headers});
  const config=payoutConfig(),readiness=payoutReadiness();
  const provider=config?await checkPayoutProvider(config):null;
  return NextResponse.json({readiness,provider},{headers});
}
