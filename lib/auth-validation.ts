import { selectedDays, normalizeWindow } from "./lunch-schedule";
import { z } from "zod";

export const passwordSchema = z.string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use 72 characters or fewer.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Use 72 bytes or fewer.")
  .regex(/[a-z]/, "Add a lowercase letter.")
  .regex(/[A-Z]/, "Add an uppercase letter.")
  .regex(/[0-9]/, "Add a number.");

// Existing User.username is nullable and uniquely constrained across all roles.
export const accountUsernameSchema = z.string().trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/, "Use 3–32 letters, numbers, dots, underscores or hyphens, starting with a letter or number.")
  .transform(value => value.toLowerCase());

export const accountIdentifierSchema = z.union([
  z.string().trim().email().max(254).transform(value => value.toLowerCase()),
  accountUsernameSchema,
]);

export const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  username: z.preprocess(value => value === "" ? undefined : value, accountUsernameSchema.optional()),
  phone: z.string().trim().min(7).max(24),
  otp: z.string().trim().regex(/^\d{6}$/).optional(),
  channel: z.enum(["sms", "whatsapp"]).default("sms"),
  password: passwordSchema.optional(),
  role: z.enum(["CUSTOMER", "MOTHER", "DELIVERY_AGENT"]),
  orderEmails: z.literal("on").optional(),
  offerEmails: z.enum(["on","off"]).optional().transform(value=>value==="on"?"on" as const:undefined),
  addressLine1: z.string().trim().min(3).max(160),
  locality: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  pinCode: z.string().trim().regex(/^[0-9A-Za-z -]{4,12}$/),
  kitchenName: z.string().trim().max(120).optional(),
  cuisine: z.string().trim().max(80).optional(),
  capacityPerDay: z.coerce.number().int().min(1).max(300).optional(),
  availableDays: z.string().trim().max(120).transform(raw=>selectedDays(raw).join(", ")).refine(Boolean,"Select at least one lunch day.").optional(),
  lunchWindow: z.string().trim().max(80).transform(normalizeWindow).refine(Boolean,"Choose valid lunch times with the end after the start.").optional(),
  vehicleType: z.string().trim().max(40).optional(),
  kitchenInvite: z.preprocess(v=>v===""?undefined:v,z.string().trim().regex(/^[a-f0-9]{48}$/).optional()),
}).refine((value) => Boolean(value.password) !== Boolean(value.otp), { message: "Enter your password or phone code." }).refine((value) => value.role !== "MOTHER" || Boolean(value.kitchenName && value.kitchenName.length >= 2), {
  message: "Add your kitchen name.",
  path: ["kitchenName"],
}).refine((value) => value.role !== "MOTHER" || Boolean(value.cuisine && value.cuisine.length >= 2), {
  message: "Add your main cuisine.",
  path: ["cuisine"],
}).refine((value) => value.role !== "MOTHER" || Boolean(value.capacityPerDay && value.capacityPerDay >= 1), {
  message: "Enter how many meals your kitchen can prepare each day.",
  path: ["capacityPerDay"],
}).refine((value) => value.role !== "MOTHER" || Boolean(value.availableDays && value.availableDays.length >= 2), {
  message: "Add the days you can prepare lunch orders.",
  path: ["availableDays"],
}).refine((value) => value.role !== "MOTHER" || Boolean(value.lunchWindow && value.lunchWindow.length >= 3), {
  message: "Add your lunch service time, for example 11:30 AM to 2:00 PM.",
  path: ["lunchWindow"],
}).refine((value) => value.role !== "DELIVERY_AGENT" || Boolean(value.vehicleType && value.vehicleType.length >= 2), {
  message: "Choose or enter a vehicle type.",
  path: ["vehicleType"],
});

export const loginSchema = z.object({
  phone: z.string().trim().min(7).max(24),
  otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code sent to your phone."),
  channel: z.enum(["sms", "whatsapp"]).default("sms"),
});

const adminUsernameSchema = z.string().trim()
  .min(3, "Use at least 3 characters for the username.")
  .max(32, "Usernames can be up to 32 characters.")
  .regex(/^[A-Za-z0-9._-]+$/, "Use letters, numbers, dots, underscores or hyphens.");

export const adminLoginSchema = z.object({
  username: z.union([adminUsernameSchema, z.string().trim().email().max(254)]),
  password: passwordSchema,
  authenticatorCode: z.string().trim().max(40).optional(),
});

export const adminCreateSchema = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(100),
  username: adminUsernameSchema,
  email: z.string().trim().email().max(254),
  password: passwordSchema,
});

export const otpRequestSchema = z.object({
  phone: z.string().trim().min(7).max(24),
  purpose: z.enum(["signup", "login"]),
  channel: z.enum(["sms", "whatsapp"]).default("sms"),
  role: z.enum(["CUSTOMER", "MOTHER", "DELIVERY_AGENT"]).optional(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(32).max(256),
  password: passwordSchema,
});

export const emailSchema = z.object({ email: z.string().trim().email().max(254) });

export const emailPasswordLoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72).refine((value) => new TextEncoder().encode(value).length <= 72),
});

// Accept older Android/web clients that still send an email property.
export const accountPasswordLoginSchema = z.union([
  emailPasswordLoginSchema.transform(({email,password})=>({identifier:email.toLowerCase(),password})),
  z.object({identifier:accountIdentifierSchema,password:emailPasswordLoginSchema.shape.password}),
]);

export const adminBootstrapSchema = adminCreateSchema.extend({
  setupCode: z.string().min(32).max(128),
});
