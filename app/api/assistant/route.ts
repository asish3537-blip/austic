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

const limits = new Map<string, { count: number; expiresAt: number }>();
const MAX_REQUESTS_PER_MINUTE = 12;

function aiProvider(email: string) {
  if (process.env.PAUSTIK_LIVE_AI_ENABLED !== "true") return null;
  const testAccount = process.env.PAUSTIK_GEMINI_TEST_EMAIL?.trim().toLowerCase();
  if (process.env.GEMINI_API_KEY && testAccount && email.toLowerCase() === testAccount) return "gemini";
  if (process.env.OPENAI_API_KEY) return "openai";
  return null;
}

const PAUSSTIK_INSTRUCTIONS = `You are Paustik's in-app helper. Help customers, mother entrepreneurs, couriers, and administrators understand how to use this app. Keep replies clear, concise, kind, and practical. Answer in the language the user used when feasible.

Paustik marketplace facts: families discover nearby mother-led kitchens and their menus; customer discovery and courier offer search cover up to 25 km; sample meal prices are Base ₹69, Egg ₹79, Cheese ₹89, Chicken ₹99, with three components per meal; customers can choose 3–7 meal days for one week, then renew manually; cancel a meal at least five hours before delivery, and eligible collected value less a ₹5 processing fee is returned to the wallet; delivery fees are calculated at checkout and can vary by distance and offers. Couriers accept jobs, confirm kitchen pickup and customer handover, and may share GPS only while an assigned order is active. Admin access is created and managed through the restricted admin area.

Be transparent: Razorpay checkout may be configured in Test Mode or Live Mode; use the mode displayed in Payment methods. Bank payouts are separate and must never be implied by a customer payment; an order or preview must never be described as paid unless the app explicitly confirms a recorded payment. Do not invent nearby availability, order status, account details, live income, delivery ETAs, eligibility, or policy beyond the facts above. You do not have access to the user's private records and cannot place, cancel, or refund orders, publish a menu, or change accounts. Direct users to their signed-in workspace for those actions. Never ask users to send passwords, one-time codes, full payment-card details, or bank credentials.`;

export async function GET(request:Request) {
  const user = await getCurrentUser();
  const role: HelpRole = user?.status === "ACTIVE" ? user.role : "GUEST";
  const provider = user?.status === "ACTIVE" && new URL(request.url).searchParams.get("mode") !== "guided" ? aiProvider(user.email) : null;
  return NextResponse.json({ mode: provider ? "ai" : "guided", provider, links: helpLinks(role), role }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const user = await getCurrentUser();
  const role: HelpRole = user?.status === "ACTIVE" ? user.role : "GUEST";
  const provider = user?.status === "ACTIVE" ? aiProvider(user.email) : null;
  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Send a message to Paustik help." }, { status: 400 }); }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") {
    return NextResponse.json({ error: "Send a valid message to continue." }, { status: 400 });
  }

  const fallback = guidedHelp(parsed.data.messages.at(-1)!.content, role,parsed.data.language);
  if(parsed.data.guidedOnly)return NextResponse.json(fallback);
  if (!provider || !user || user.status !== "ACTIVE") return NextResponse.json(fallback);

  const now = Date.now();
  const currentLimit = limits.get(user.id);
  if (currentLimit && currentLimit.expiresAt > now && currentLimit.count >= MAX_REQUESTS_PER_MINUTE) {
    return NextResponse.json({ error: "Please wait a minute before asking another question." }, { status: 429 });
  }
  if (!currentLimit || currentLimit.expiresAt <= now) limits.set(user.id, { count: 1, expiresAt: now + 60_000 });
  else currentLimit.count += 1;

  try {
    if (provider === "gemini") {
      const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
      const reply = await geminiReply(model, parsed.data.messages.slice(-10), parsed.data.language, request.signal);
      if (!reply) return NextResponse.json(fallback);
      return NextResponse.json({ reply, links: helpLinks(role), mode: "ai", provider });
    }
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 20_000, maxRetries: 1 });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6-astra",
      instructions: PAUSSTIK_INSTRUCTIONS,
      input: parsed.data.messages.slice(-10).map((message) => ({ role: message.role, content: message.content })),
      max_output_tokens: 260,
      store: false,
    });
    return NextResponse.json({ reply: response.output_text || fallback.reply, links: helpLinks(role), mode: "ai" });
  } catch (error) {
    console.error("Paustik AI helper request failed.", error instanceof Error ? error.name : "unknown error");
    return NextResponse.json({ ...fallback, notice: "Live AI is unavailable. Showing guided help instead." });
  }
}

async function geminiReply(model: string, messages: { role: "user" | "assistant"; content: string }[], language: "en" | "hi" | "or", signal: AbortSignal) {
  const context = messages.slice(messages.findIndex(message => message.role === "user"));
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(6500)]),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: PAUSSTIK_INSTRUCTIONS + "\nReply in " + { en: "English", hi: "Hindi", or: "Odia" }[language] + ". Refer users to the Deliveries panel for their own delivery status or time." }] },
      contents: context.map(message => ({ role: message.role === "assistant" ? "model" : "user", parts: [{ text: message.content }] })),
      generationConfig: { maxOutputTokens: 420 },
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Gemini request failed");
  const data: { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] } = await response.json();
  return data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? "").join("").trim();
}
