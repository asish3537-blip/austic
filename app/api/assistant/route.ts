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
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  guidedOnly: z.boolean().default(false),
  language:z.enum(["en","hi","or"]).default("en"),
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(4000) })).min(1).max(12),
});

const PRIVATE = { "Cache-Control": "private, no-store" };

function aiProvider(email: string) {
  if (process.env.PAUSTIK_LIVE_AI_ENABLED !== "true" || !process.env.OPENAI_API_KEY?.trim()) return null;
  const testAccount = (process.env.PAUSTIK_OPENAI_TEST_EMAIL ?? process.env.PAUSTIK_GEMINI_TEST_EMAIL)?.trim().toLowerCase();
  return testAccount && email.toLowerCase() === testAccount ? "openai" : null;
}

const PAUSSTIK_INSTRUCTIONS = `You are Paustik's in-app helper. Help customers, mother entrepreneurs, couriers, and administrators understand how to use this app. Keep replies clear, concise, kind, and practical. Answer in the language the user used when feasible.

Paustik marketplace facts: families discover nearby mother-led kitchens and their menus; customer discovery and courier offer search cover up to 25 km; sample meal prices are Base ₹69, Egg ₹79, Cheese ₹89, Chicken ₹99, with three components per meal; customers can choose 3–7 meal days for one week, then renew manually; cancel a meal at least five hours before delivery, and eligible collected value less a ₹5 processing fee is returned to the wallet; delivery fees are calculated at checkout and can vary by distance and offers. Couriers accept jobs, confirm kitchen pickup and customer handover, and may share GPS only while an assigned order is active. Admin access is created and managed through the restricted admin area.

Be transparent: Razorpay checkout may be configured in Test Mode or Live Mode; use the mode displayed in Payment methods. Bank payouts are separate and must never be implied by a customer payment; an order or preview must never be described as paid unless the app explicitly confirms a recorded payment. Do not invent nearby availability, order status, account details, live income, delivery ETAs, eligibility, or policy beyond the facts above. You do not have access to the user's private records and cannot place, cancel, or refund orders, publish a menu, or change accounts. Direct users to their signed-in workspace for those actions. Never ask users to send passwords, one-time codes, full payment-card details, or bank credentials.`;

export async function GET(request:Request) {
  const user = await getCurrentUser();
  const role: HelpRole = user?.status === "ACTIVE" ? user.role : "GUEST";
  const provider = user?.status === "ACTIVE" && new URL(request.url).searchParams.get("mode") !== "guided" ? aiProvider(user.email) : null;
  return NextResponse.json({ mode: provider ? "ai" : "guided", provider, links: helpLinks(role), role }, { headers: PRIVATE });
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const user = await getCurrentUser();
  const role: HelpRole = user?.status === "ACTIVE" ? user.role : "GUEST";
  const provider = user?.status === "ACTIVE" ? aiProvider(user.email) : null;
  let body: unknown;
  try { body = JSON.parse(await readBoundedBody(request, 64 * 1024)); }
  catch (error) { return NextResponse.json({ error: error instanceof RequestTooLarge ? "That message is too large." : "Send a message to Paustik help." }, { status: error instanceof RequestTooLarge ? 413 : 400, headers: PRIVATE }); }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") {
    return NextResponse.json({ error: "Send a valid message to continue." }, { status: 400 });
  }

  const question = parsed.data.messages.at(-1)!.content;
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

