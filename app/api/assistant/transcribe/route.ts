import OpenAI from "openai";
import { NextResponse } from "next/server";
import { AdminAuthError, reserveAdminAttempt } from "@/lib/admin-authenticator";
import { getCurrentUser } from "@/lib/auth";
import { HELP_AUDIO_FORMATS, HELP_AUDIO_MAX_BYTES, helpAudioType } from "@/lib/help-audio";
import { rejectCrossOrigin } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 25;

const headers = { "Cache-Control": "private, no-store" };

function failure(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers });
}

export async function POST(request: Request) {
  const originError = rejectCrossOrigin(request);
  if (originError) return originError;

  const user = await getCurrentUser();
  if (user?.status !== "ACTIVE") return failure("Sign in to use Paustik voice transcription.", 401);

  const key = process.env.OPENAI_API_KEY?.trim();
  if (process.env.PAUSTIK_LIVE_AI_ENABLED !== "true" || !key) {
    return failure("Voice transcription is unavailable. You can still type your question.", 503);
  }

  const type = helpAudioType(request.headers.get("content-type") ?? "");
  if (!type || !request.body) return failure("Record a question to continue.", 415);
  if (Number(request.headers.get("content-length")) > HELP_AUDIO_MAX_BYTES) {
    return failure("That recording was too large. Try a shorter question.", 413);
  }

  const reader = request.body.getReader();
  const bytes = new Uint8Array(HELP_AUDIO_MAX_BYTES);
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.byteLength > bytes.byteLength) {
        void reader.cancel().catch(() => {});
        return failure("That recording was too large. Try a shorter question.", 413);
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
  } catch {
    return failure("Paustik could not read the recording. Try again.", 400);
  } finally {
    reader.releaseLock();
  }
  if (!size) return failure("No audio was recorded. Try again or type your question.", 400);

  try {
    await reserveAdminAttempt("assistant-transcribe:" + user.id, 10);
    const client = new OpenAI({ apiKey: key, timeout: 14_000, maxRetries: 0 });
    const file = new File([bytes.subarray(0, size)], "question." + HELP_AUDIO_FORMATS[type], { type });
    const result = await client.audio.transcriptions.create({ file, model: "gpt-transcribe" }, { signal: request.signal });
    const text = result.text.trim().slice(0, 1200);
    return text
      ? NextResponse.json({ text }, { headers })
      : failure("I did not hear a question. Try again or type below.", 422);
  } catch (error) {
    if (error instanceof AdminAuthError && error.status === 429) {
      return failure("Voice transcription has reached its short-term limit. You can still type.", 429);
    }
    if (error instanceof OpenAI.APIError) {
      console.error("Paustik voice transcription failed.", { status: error.status });
    }
    return failure("Voice transcription is unavailable. Try again or type your question.", 503);
  }
}
