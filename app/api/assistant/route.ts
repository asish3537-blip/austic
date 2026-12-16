import { findAvailableSonaliSattu, setSonaliWatch, sonaliProductLink } from "@/lib/sonali-availability";
import { loadCustomerKitchenDiscovery } from "@/lib/customer-kitchens";
import { emailConfig } from "@/lib/email";
import { transcribeHelpAudio } from "@/lib/help-voice-transcription";
import { assistantAction } from "@/lib/assistant-actions";
import { AdminAuthError, reserveAdminAttempt } from "@/lib/admin-authenticator";
import { readBoundedBody, RequestTooLarge } from "@/lib/request-body";
import { guidedHelp, helpLinks, type HelpRole } from "@/lib/assistant-guides";
import OpenAI from "openai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { rejectCrossOrigin } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 25;
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  guidedOnly: z.boolean().default(false),
  language:z.enum(["en","hi","or"]).default("en"),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(4000) })).min(1).max(12),
});

const PRIVATE = { "Cache-Control": "private, no-store" };

function aiProvider() {
  return process.env.PAUSTIK_LIVE_AI_ENABLED === "true" && process.env.OPENAI_API_KEY?.trim() ? "openai" : null;
}

const PAUSSTIK_INSTRUCTIONS = `You are Paustik's in-app helper. Help customers, mother entrepreneurs, couriers, and administrators understand how to use this app. Keep replies clear, concise, kind, and practical. Answer in the language the user used when feasible.

Paustik marketplace facts: families discover nearby mother-led kitchens and their menus; customer discovery and courier offer search cover up to 25 km; sample meal prices are Base ₹69, Egg ₹79, Cheese ₹89, Chicken ₹99, with three components per meal; customers can choose 3–7 meal days for one week, then renew manually; cancel a meal at least five hours before delivery, and eligible collected value less a ₹5 processing fee is returned to the wallet; delivery fees are calculated at checkout and can vary by distance and offers. Couriers accept jobs, confirm kitchen pickup and customer handover, and may share GPS only while an assigned order is active. Admin access is created and managed through the restricted admin area.

Be transparent: Razorpay checkout may be configured in Test Mode or Live Mode; use the mode displayed in Payment methods. Bank payouts are separate and must never be implied by a customer payment; an order or preview must never be described as paid unless the app explicitly confirms a recorded payment. Do not invent nearby availability, order status, account details, live income, delivery ETAs, eligibility, or policy beyond the facts above. You do not have access to the user's private records and cannot place, cancel, or refund orders, publish a menu, or change accounts. Direct users to their signed-in workspace for those actions. Never ask users to send passwords, one-time codes, full payment-card details, or bank credentials.`;

export async function GET(request:Request) {
  const user = await getCurrentUser();
  const role: HelpRole = user?.status === "ACTIVE" ? user.role : "GUEST";
  const provider = user?.status === "ACTIVE" && new URL(request.url).searchParams.get("mode") !== "guided" ? aiProvider() : null;
  return NextResponse.json({ mode: provider ? "ai" : "guided", provider, links: helpLinks(role), role }, { headers: PRIVATE });
}

async function updateSattuWatch(request: Request) {
  const user = await getCurrentUser();
  if (user?.status !== "ACTIVE" || user.role !== "CUSTOMER" || !user.emailVerifiedAt || user.email.endsWith("@paustik.invalid")) {
    return NextResponse.json({ error: "Sign in with a verified customer email to save an availability alert." }, { status: 403, headers: PRIVATE });
  }
  const raw = await readBoundedBody(request, 256).catch(() => "");
  const enabled = raw === "subscribe";
  if (!enabled && raw !== "cancel") return NextResponse.json({ error: "Choose an availability alert action." }, { status: 400, headers: PRIVATE });
  if (enabled && !emailConfig()) return NextResponse.json({ error: "Availability emails are currently unavailable." }, { status: 503, headers: PRIVATE });
  await setSonaliWatch(user.id, enabled);
  return NextResponse.json({ subscribed: enabled }, { headers: PRIVATE });
}

async function navigateHelp(question: string, user: Awaited<ReturnType<typeof getCurrentUser>>) {
  const sonali = /\bsonali\b/i.test(question);
  const sattu = /\bsattu\b|ସତୁ|सत्तू/i.test(question);
  const customer = user?.status === "ACTIVE" && user.role === "CUSTOMER" ? user : null;
  if (!sonali || !/kitchen|sattu|ସତୁ|सत्तू/i.test(question)) return;
  if (!customer) {
    const href = "/browse?q=Sonali#nearby-kitchens";
    return { reply: "Browse Sonali’s Kitchen. Sign in as a customer to check sattu and delivery availability.", links: [{ label: "Find Sonali’s Kitchen", href }], navigateTo: href, actionable: true };
  }
  if (sattu) {
    try {
      const product = await findAvailableSonaliSattu(customer.id);
      if (product) {
        const href = "/customer/kitchens/" + product.kitchenId;
        return { reply: "Sonali’s Kitchen has sattu available for your delivery location.", links: [{ label: "Open Sonali’s Kitchen", href }, { label: "View sattu", href: sonaliProductLink(product.kitchenId) }], navigateTo: href, actionable: true };
      }
      return { reply: "Sattu from Sonali’s Kitchen is unavailable for your saved delivery location right now. Check again tomorrow or request a one-time email when it becomes available.", links: [{ label: "Browse homemade products", href: "/customer/marketplace#product-catalog" }], availabilityAlert: true, actionable: true };
    } catch {
      return { reply: "Paustik couldn’t check Sonali Kitchen’s stock right now. Try again shortly.", links: [{ label: "Browse homemade products", href: "/customer/marketplace#product-catalog" }], actionable: true };
    }
  }
  try {
    const discovery = await loadCustomerKitchenDiscovery(customer.id);
    const kitchen = discovery.kitchens.find(item => /\bsonali\b/i.test(item.name));
    if (kitchen) {
      const href = "/customer/kitchens/" + kitchen.id;
      return { reply: "Open Sonali’s Kitchen to see the current menu.", links: [{ label: "Open Sonali’s Kitchen", href }], navigateTo: href, actionable: true };
    }
  } catch {
    return { reply: "Paustik couldn’t load local kitchens right now. Try again shortly.", actionable: true, links: [] };
  }
  return { reply: "Sonali’s Kitchen isn’t listed for your current delivery area. Check again tomorrow or browse nearby kitchens.", links: [{ label: "Browse nearby kitchens", href: "/customer/dashboard#customer-discover" }], actionable: true };
}

export async function POST(request: Request) {
  const task = new URL(request.url).searchParams.get("task");
  if (task === "transcribe") return transcribeHelpAudio(request);
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;
  if (task === "sattu-alert") return updateSattuWatch(request);

  const user = await getCurrentUser();
  const role: HelpRole = user?.status === "ACTIVE" ? user.role : "GUEST";
  const provider = user?.status === "ACTIVE" ? aiProvider() : null;
  let body: unknown;
  try { body = JSON.parse(await readBoundedBody(request, 64 * 1024)); }
  catch (error) { return NextResponse.json({ error: error instanceof RequestTooLarge ? "That message is too large." : "Send a message to Paustik help." }, { status: error instanceof RequestTooLarge ? 413 : 400, headers: PRIVATE }); }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") {
    return NextResponse.json({ error: "Send a valid message to continue." }, { status: 400 });
  }

  const question = parsed.data.messages.at(-1)!.content;
  const navigation = await navigateHelp(question, user);
  if (navigation) return NextResponse.json(navigation, { headers: PRIVATE });
  const action = assistantAction(question, role, parsed.data.language);
  if (action) return NextResponse.json(action, { headers: PRIVATE });
  const fallback = guidedHelp(question, role, parsed.data.language);
  if(parsed.data.guidedOnly)return NextResponse.json(fallback, { headers: PRIVATE });
  if (!provider || !user || user.status !== "ACTIVE") return NextResponse.json(fallback);

  try {
    await reserveAdminAttempt("assistant-reply:" + user.id, 30);
  } catch (error) {
    if (error instanceof AdminAuthError && error.status === 429) {
      return NextResponse.json({ ...fallback, notice: "Live AI has reached its short-term limit. Showing guided help." }, { headers: PRIVATE });
    }
    return NextResponse.json(fallback, { headers: PRIVATE });
  }

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY?.trim(), timeout: 8000, maxRetries: 0 });
    const model = process.env.OPENAI_MODEL?.trim() || "gpt-6-luna";
    const options: OpenAI.Responses.ResponseCreateParamsNonStreaming = {
      model,
      ...(model === "gpt-6-luna" ? { reasoning: { effort: "none" as const } } : {}),
      instructions: PAUSSTIK_INSTRUCTIONS + "\nReply in " + { en: "English", hi: "Hindi", or: "Odia" }[parsed.data.language] + ". Direct customers to Deliveries for their order status. Do not generate URLs or download links. Paustik supplies checked internal actions separately.",
      input: parsed.data.messages.slice(-10).map((message) => ({ role: message.role, content: message.content })),
      max_output_tokens: 380,
      store: false,
    };
    const send = (params: OpenAI.Responses.ResponseCreateParamsNonStreaming) =>
      client.responses.create(params, { signal: request.signal });
    const response = await send(options).catch((error: unknown) => {
      // Retry only when the configured model is unavailable to this project.
      if (!(error instanceof OpenAI.APIError) || error.code !== "model_not_found" || model === "gpt-4.1-mini") throw error;
      const { reasoning: _unused, ...rest } = options;
      return send({ ...rest, model: "gpt-4.1-mini" });
    });
    const reply = response.output_text?.trim();
    return NextResponse.json(reply ? { reply, links: helpLinks(role), mode: "ai", provider } : fallback, { headers: PRIVATE });
  } catch (error) {
    const status = error instanceof OpenAI.APIError ? error.status : undefined;
    const rawCode = error instanceof OpenAI.APIError ? error.code : undefined;
    const code = rawCode && /^[a-z0-9_]{1,64}$/.test(rawCode) ? rawCode : "unclassified";
    console.error("Paustik AI helper request failed.", { status, code, errorType: error instanceof Error ? error.constructor.name : "unknown" });
    return NextResponse.json({ ...fallback, notice: "Live AI is unavailable. Showing guided help instead." }, { headers: PRIVATE });
  }
}

