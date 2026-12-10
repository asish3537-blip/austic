import {createHash, createHmac, timingSafeEqual} from "node:crypto";
import {z} from "zod";
import {prisma} from "@/lib/prisma";
import {whatsappSupportReply} from "@/lib/whatsapp-support-replies";

export const runtime = "nodejs";
export const maxDuration = 20;
const maxBytes = 256 * 1024;
const textMessage = z.object({
  id:z.string().min(8).max(256), from:z.string().regex(/^\d{7,15}$/),
  timestamp:z.string().regex(/^\d{10}$/), type:z.literal("text"),
  text:z.object({body:z.string().min(1).max(4096)})
});
const webhook = z.object({
  object:z.literal("whatsapp_business_account"),
  entry:z.array(z.object({id:z.string(),changes:z.array(z.object({
    field:z.string(), value:z.object({
      metadata:z.object({phone_number_id:z.string()}).optional(),
      messages:z.array(z.unknown()).optional()
    })
  }))}))
});
const respond = (message: string, status: number) =>
  new Response(message,{status,headers:{"Cache-Control":"no-store","Content-Type":"text/plain; charset=utf-8"}});

function secureEquals(a: string, b: string) {
  const x=Buffer.from(a), y=Buffer.from(b);
  return x.length===y.length && timingSafeEqual(x,y);
}

function config() {
  if (process.env.META_WHATSAPP_BOT_ENABLED !== "true") return null;
  const appSecret=process.env.META_WHATSAPP_BOT_APP_SECRET;
  const verifyToken=process.env.META_WHATSAPP_BOT_VERIFY_TOKEN;
  const accessToken=process.env.META_WHATSAPP_BOT_ACCESS_TOKEN;
  const phone=process.env.META_WHATSAPP_BOT_PHONE_NUMBER_ID;
  const waba=process.env.META_WHATSAPP_BOT_WABA_ID;
  const version=process.env.META_WHATSAPP_BOT_API_VERSION || "v27.0";
  if (!appSecret || !verifyToken || verifyToken.length<24 || !accessToken ||
      !phone || !/^\d{8,25}$/.test(phone) || !waba || !/^\d{8,25}$/.test(waba) ||
      !/^v\d+\.\d+$/.test(version)) return null;
  return {appSecret,verifyToken,accessToken,phone,waba,version};
}

export function GET(request: Request) {
  const settings=config();
  if (!settings) return respond("Unavailable",404);
  const query=new URL(request.url).searchParams;
  const challenge=query.get("hub.challenge");
  if (query.get("hub.mode") !== "subscribe" || !challenge || !/^\d{1,50}$/.test(challenge) ||
      !secureEquals(query.get("hub.verify_token")??"",settings.verifyToken)) return respond("Forbidden",403);
  return respond(challenge,200);
}

async function rawBody(request: Request) {
  const reader=request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[]=[];
  let size=0;
  for (;;) {
    const {done,value}=await reader.read();
    if (done) return Buffer.concat(chunks,size);
    size+=value.byteLength;
    if (size>maxBytes) {await reader.cancel();return null;}
    chunks.push(value);
  }
}

export async function POST(request: Request) {
  const settings=config();
  if (!settings) return respond("Unavailable",404);
  const signature=request.headers.get("x-hub-signature-256")??"";
  if (!/^sha256=[0-9a-f]{64}$/.test(signature)) return respond("Forbidden",403);
  const raw=await rawBody(request).catch(()=>null);
  if (!raw) return respond("Payload too large or unavailable",413);
  const expected="sha256="+createHmac("sha256",settings.appSecret).update(raw).digest("hex");
  if (!secureEquals(signature,expected)) return respond("Forbidden",403);
  const body=webhook.safeParse(await Promise.resolve().then(()=>JSON.parse(raw.toString("utf8"))).catch(()=>null));
  if (!body.success) return respond("Invalid payload",400);
  const received=body.data.entry.filter(entry=>entry.id===settings.waba).flatMap(entry=>entry.changes)
    .filter(change=>change.field==="messages"&&change.value.metadata?.phone_number_id===settings.phone)
    .flatMap(change=>change.value.messages??[]);
  const jobs = received.map(value=>textMessage.safeParse(value)).flatMap(row=>row.success?[row.data]:[]);
  if (!jobs.length) return respond("OK",200);
  if (jobs.length>24) return respond("Batch exceeds limit",413);
  try {
    // Old callbacks cannot initiate a new conversation or create a reply after deduplication expires.
    const now=Date.now();
    const oldest=now-23*60*60*1000;
    for (let i=0;i<jobs.length;i+=8) {
      await Promise.all(jobs.slice(i,i+8).map(async inbound=>{
        const timestamp=Number(inbound.timestamp)*1000;
        if (timestamp<oldest || timestamp>now+300000) return;
        const text=whatsappSupportReply(inbound.text.body);
        if (!text) return;
        const messageHash=createHash("sha256").update(settings.phone+":"+inbound.id).digest("hex");
        const claimed=await prisma.whatsappSupportReceipt.createMany({data:{messageHash},skipDuplicates:true});
        if (!claimed.count) return;
        const response=await fetch(`https://graph.facebook.com/${settings.version}/${settings.phone}/messages`,{
          method:"POST", redirect:"error", signal:AbortSignal.timeout(4000),
          headers:{Authorization:`Bearer ${settings.accessToken}`,"Content-Type":"application/json"},
          body:JSON.stringify({messaging_product:"whatsapp",to:inbound.from,type:"text",text:{body:text,preview_url:false}})
        }).catch(()=>null);
        if (!response || !response.ok) {
          // An ambiguous timeout can follow provider acceptance. Keep the receipt to avoid duplicate replies.
          if (response && response.status===429) {
            await prisma.whatsappSupportReceipt.delete({where:{messageHash}});
            throw new Error("WhatsApp rate limited");
          }
          console.error("Paustik WhatsApp support reply unavailable",response?.status??"transport");
        }
      }));
    }
    return respond("OK",200);
  } catch {
    return respond("Retry later",503);
  }
}
