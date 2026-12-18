import {prisma} from "@/lib/prisma";
import {offersEmailConsent} from "@/lib/customer-email-kinds";

const headers={"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"};
function page(content:string,status=200){
 return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paustik email preferences</title>
 <main style="max-width:420px;margin:10vh auto;padding:24px;background:#f4f7ed;color:#16493f;border-radius:20px;font:16px/1.6 system-ui"><h1>Paustik offers</h1>${content}<p>Order emails are managed separately.</p><a href="/account/settings#email-preferences">Email preferences</a></main></html>`,{headers,status});
}
// GET must be inert because mail clients prefetch links. A campaign notification UUID
// identifies only that recipient's offer subscription at the time of the mailing.
export function GET(){
 return page('<form method="post"><button name="List-Unsubscribe" value="One-Click" style="font:inherit;background:#16493f;color:white;padding:12px;border:0;border-radius:10px">Unsubscribe from offers</button></form>');
}
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return page("Invalid link.",400);
 const form=await request.formData().catch(()=>null);
 if(form?.get("List-Unsubscribe")!=="One-Click")return page("Invalid request.",400);
 const offer=await prisma.notification.findFirst({where:{id,kind:"OFFER_CAMPAIGN"},select:{userId:true,createdAt:true}});
 if(!offer)return page("Use the link in your most recent offer.",404);
 await prisma.$transaction(async tx=>{
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${"customer-email:"+offer.userId}))::text`;
   await tx.notification.deleteMany({where:{userId:offer.userId,kind:offersEmailConsent,createdAt:{lte:offer.createdAt}}});
 });
 return page("Your unsubscribe request was processed. Any later subscription is unchanged.");
}
