// Client-safe campaign rules for "TP-CAMP OneSuite — The Next Generation".
// Presentation and form validation only: nothing here grants access, licences or entitlements.
import { z } from "zod";
import type { PlanId } from "./plans";

export const CAMPAIGN_ID = "ONESUITE-LAUNCH-2027";
export const PROMO_TERMS_VERSION = "founding-2027-v2";
/** Promotional registration deadline: 3 January 2027, 11:59 PM AST (UTC-4). */
export const PROMO_DEADLINE_ISO = "2027-01-03T23:59:59.999-04:00";
/** Official launch: 4 January 2027, 00:00 AST (UTC-4). */
export const LAUNCH_ISO = "2027-01-04T00:00:00.000-04:00";
export const PROMO_DEADLINE_MS = Date.parse(PROMO_DEADLINE_ISO);
export const LAUNCH_MS = Date.parse(LAUNCH_ISO);

export type OfferType = "founding_6_months" | "standard_30_days";
/** Mirrors the database trigger, which is the authority for stored registrations. */
export function offerFor(atMs: number): OfferType {
  return atMs <= PROMO_DEADLINE_MS ? "founding_6_months" : "standard_30_days";
}

/**
 * Trial package per offer (management amendment, 8 Dec 2026). Presentation and
 * registration configuration only — never grants access, licences or entitlements.
 * Founding Users receive Growth allowances, presented publicly as the Founding User
 * enhanced-access package; Growth pricing and seat/device counts are not published.
 */
export type TrialPackage = {
  packageKey: "growth" | "starter"; publicName: string; months: number | null; days: number | null;
  allowances: { catalogueRecords: number; activeProjects: number; contractsPerMonth: number; invoicesPerMonth: number; financeTransactionsPerMonth: number };
};
export const FOUNDING_PACKAGE: TrialPackage = {
  packageKey: "growth", publicName: "Founding User Enhanced Access", months: 6, days: null,
  allowances: { catalogueRecords: 300, activeProjects: 50, contractsPerMonth: 10, invoicesPerMonth: 75, financeTransactionsPerMonth: 500 },
};
export function packageFor(offer: OfferType): TrialPackage | { packageKey: "starter"; publicName: string; months: null; days: 30 } {
  return offer === "founding_6_months" ? FOUNDING_PACKAGE : { packageKey: "starter", publicName: "Starter", months: null, days: 30 };
}
export const FOUNDING_ALLOWANCE_LINES = [
  "300 catalogue records", "50 active projects", "10 contracts per month", "75 invoices per month",
  "500 finance transactions per month", "Split Sheets included", "All five integrated applications",
] as const;

export type Countdown = { days: number; hours: number; minutes: number; seconds: number; done: boolean };
export function countdownTo(targetMs: number, nowMs: number): Countdown {
  const diff = Math.max(0, targetMs - nowMs);
  const s = Math.floor(diff / 1000);
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60, done: diff === 0 };
}

/** Public self-service checkout is Starter only. Other packages are sold through consultation. */
export const PUBLIC_CHECKOUT_PLAN_IDS: readonly PlanId[] = ["starter"];
export const PUBLIC_PLAN_IDS: readonly PlanId[] = ["starter", "pro", "institutional"];
export function isCheckoutAllowed(planId: PlanId, ctx: { isSuperAdmin: boolean; hasPaidOrderForPlan: boolean }) {
  if (PUBLIC_CHECKOUT_PLAN_IDS.includes(planId)) return true;
  return ctx.isSuperAdmin || ctx.hasPaidOrderForPlan;
}
export const CHECKOUT_CONSULTATION_ONLY = "This package is arranged through a consultation. Please request a call and our team will contact you.";

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));
export const utmSchema = z.object({
  utm_source: opt(100), utm_medium: opt(100), utm_campaign: opt(150), utm_term: opt(150), utm_content: opt(150),
}).partial();
export type Utm = z.infer<typeof utmSchema>;

export const foundingSchema = z.object({
  fullName: z.string().trim().min(1, "Please enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(255),
  country: opt(80),
  musicRole: opt(80),
  marketingConsent: z.boolean(),
  promoTermsAccepted: z.boolean().refine((v) => v === true, "Please accept the promotional terms to register."),
  landingPath: opt(200),
  utm: utmSchema.optional(),
});
export type FoundingInput = z.input<typeof foundingSchema>;

export const consultationSchema = z.object({
  fullName: z.string().trim().min(1, "Please enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(255),
  phone: opt(40),
  country: opt(80),
  company: opt(150),
  musicRole: opt(80),
  planInterest: z.enum(["pro", "institutional"]),
  requestType: z.enum(["request_call", "book_consultation", "request_meeting", "contact_team"]),
  preferredContactMethod: z.enum(["email", "phone", "whatsapp", "video_call"]),
  meetingPreference: opt(200),
  requirements: z.string().trim().min(1, "Please tell us a little about your requirements.").max(2000),
  utm: utmSchema.optional(),
});
export type ConsultationInput = z.input<typeof consultationSchema>;

export function readUtm(search: string): Utm {
  const p = new URLSearchParams(search);
  const out: Record<string, string> = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) {
    const v = p.get(k);
    if (v) out[k] = v.slice(0, 150);
  }
  return out;
}

/** CSV with formula-injection protection for spreadsheet imports. */
export function toCsv(columns: string[], rows: Record<string, unknown>[]): string {
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n");
}
