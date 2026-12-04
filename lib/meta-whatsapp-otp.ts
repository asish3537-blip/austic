import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { normalizePhoneNumber } from "@/lib/phone-number";

export type PhoneOtpPurpose = "login" | "signup";

const DEFAULT_API_VERSION = "v27.0";
const DEFAULT_TTL_MINUTES = 5;
const MAX_ATTEMPTS = 6;

function config() {
  const accessToken = process.env.META_WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.META_WHATSAPP_PHONE_NUMBER_ID?.trim();
  const templateName = process.env.META_WHATSAPP_AUTH_TEMPLATE_NAME?.trim();
  const templateLanguage = process.env.META_WHATSAPP_TEMPLATE_LANGUAGE?.trim() || "en";
  const apiVersion = process.env.META_GRAPH_API_VERSION?.trim() || DEFAULT_API_VERSION;
  const secret = process.env.AUTH_SECRET?.trim();
  const ttlMinutes = Number(process.env.META_WHATSAPP_OTP_TTL_MINUTES || DEFAULT_TTL_MINUTES);
  if (!accessToken || !phoneNumberId || !templateName || !secret || !/^v\d+\.\d+$/.test(apiVersion) || !Number.isInteger(ttlMinutes) || ttlMinutes < 1 || ttlMinutes > 10) return null;
  return { accessToken, phoneNumberId, templateName, templateLanguage, apiVersion, secret, ttlMinutes };
}

export function isMetaWhatsappOtpConfigured() {
  return config() !== null;
}

export function isMetaWhatsappTestMode() {
  return Boolean(process.env.META_WHATSAPP_TEST_PHONE?.trim());
}

export function canUseMetaWhatsappPhone(phone: string) {
  const testPhone = process.env.META_WHATSAPP_TEST_PHONE?.trim();
  return !testPhone || normalizePhoneNumber(testPhone) === phone;
}

function phoneHash(phone: string, secret: string) {
  return createHmac("sha256", secret).update(`meta-whatsapp-otp-phone:${phone}`).digest("hex");
}

function codeHash(phone: string, purpose: PhoneOtpPurpose, code: string, secret: string) {
  return createHmac("sha256", secret).update(`meta-whatsapp-otp-code:${purpose}:${phone}:${code}`).digest("hex");
}

export class MetaWhatsAppOtpError extends Error {
  constructor() {
    super("Meta WhatsApp verification is unavailable.");
    this.name = "MetaWhatsAppOtpError";
  }
}

export async function sendMetaWhatsappOtp(phone: string, purpose: PhoneOtpPurpose) {
  const settings = config();
  if (!settings || !canUseMetaWhatsappPhone(phone)) throw new MetaWhatsAppOtpError();

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const hashedPhone = phoneHash(phone, settings.secret);
  const hashedCode = codeHash(phone, purpose, code, settings.secret);
  const expiresAt = new Date(Date.now() + settings.ttlMinutes * 60_000);
  await prisma.phoneOtpChallenge.upsert({
    where: { phoneHash_purpose: { phoneHash: hashedPhone, purpose } },
    create: { phoneHash: hashedPhone, purpose, codeHash: hashedCode, expiresAt },
    update: { codeHash: hashedCode, attempts: 0, expiresAt, usedAt: null, createdAt: new Date() },
  });

  const response = await fetch(`https://graph.facebook.com/${settings.apiVersion}/${settings.phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${settings.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: phone.replace(/\D/g, ""),
      type: "template",
      template: {
        name: settings.templateName,
        language: { code: settings.templateLanguage },
        components: [
          { type: "body", parameters: [{ type: "text", text: code }] },
          { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
        ],
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(async () => {
    await prisma.phoneOtpChallenge.deleteMany({ where: { phoneHash: hashedPhone, purpose, codeHash: hashedCode } });
    throw new MetaWhatsAppOtpError();
  });

  if (!response.ok) {
    await prisma.phoneOtpChallenge.deleteMany({ where: { phoneHash: hashedPhone, purpose, codeHash: hashedCode } });
    throw new MetaWhatsAppOtpError();
  }
}

export async function checkMetaWhatsappOtp(phone: string, purpose: PhoneOtpPurpose, code: string) {
  const settings = config();
  if (!settings) throw new MetaWhatsAppOtpError();
  if (!canUseMetaWhatsappPhone(phone)) return false;
  const hashedPhone = phoneHash(phone, settings.secret);
  const challenge = await prisma.phoneOtpChallenge.findUnique({ where: { phoneHash_purpose: { phoneHash: hashedPhone, purpose } } });
  const now = new Date();
  if (!challenge || challenge.usedAt || challenge.expiresAt <= now || challenge.attempts >= MAX_ATTEMPTS) return false;

  const expected = Buffer.from(challenge.codeHash, "hex");
  const actual = Buffer.from(codeHash(phone, purpose, code, settings.secret), "hex");
  const matches = expected.length === actual.length && timingSafeEqual(expected, actual);
  if (!matches) {
    await prisma.phoneOtpChallenge.updateMany({
      where: { id: challenge.id, codeHash: challenge.codeHash, attempts: { lt: MAX_ATTEMPTS }, usedAt: null, expiresAt: { gt: now } },
      data: { attempts: { increment: 1 } },
    });
    return false;
  }

  const consumed = await prisma.phoneOtpChallenge.updateMany({
    where: { id: challenge.id, codeHash: challenge.codeHash, attempts: { lt: MAX_ATTEMPTS }, usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });
  return consumed.count === 1;
}
