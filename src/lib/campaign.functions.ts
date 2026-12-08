import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { consultationSchema, foundingSchema } from "./campaign.core";

/** Public: joins the Founding User list. No account needed. Timestamp and eligibility are set by the database. */
export const registerFoundingUser = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => foundingSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const u = data.utm ?? {};
    const { data: row, error } = await supabaseAdmin
      .from("founding_user_registrations")
      .insert({
        email: data.email, email_normalized: data.email, full_name: data.fullName,
        country: data.country ?? null, music_role: data.musicRole ?? null,
        marketing_consent: data.marketingConsent, promo_terms_accepted: true,
        promo_terms_version: (await import("./campaign.core")).PROMO_TERMS_VERSION,
        utm_source: u.utm_source ?? null, utm_medium: u.utm_medium ?? null, utm_campaign: u.utm_campaign ?? null,
        utm_term: u.utm_term ?? null, utm_content: u.utm_content ?? null, landing_path: data.landingPath ?? null,
      })
      .select("registered_at, offer_type")
      .single();
    if (error) {
      if (error.code === "23505") return { ok: false as const, reason: "duplicate" as const };
      console.error("[campaign] founding insert failed", error.code);
      return { ok: false as const, reason: "unavailable" as const };
    }
    return { ok: true as const, registeredAt: row.registered_at, offerType: row.offer_type };
  });

/** Public: Pro / Institutional consultation request. */
export const submitConsultationRequest = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => consultationSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const u = data.utm ?? {};
    const { error } = await supabaseAdmin.from("consultation_requests").insert({
      full_name: data.fullName, email: data.email, phone: data.phone ?? null, country: data.country ?? null,
      company: data.company ?? null, music_role: data.musicRole ?? null, plan_interest: data.planInterest,
      request_type: data.requestType, preferred_contact_method: data.preferredContactMethod,
      meeting_preference: data.meetingPreference ?? null, requirements: data.requirements,
      utm_source: u.utm_source ?? null, utm_medium: u.utm_medium ?? null, utm_campaign: u.utm_campaign ?? null,
      utm_term: u.utm_term ?? null, utm_content: u.utm_content ?? null,
    });
    if (error) {
      console.error("[campaign] consultation insert failed", error.code);
      return { ok: false as const };
    }
    return { ok: true as const };
  });

type Row = Record<string, string | number | boolean | null>;
const FOUNDING_COLS = ["registered_at", "email", "full_name", "country", "music_role", "offer_type", "promo_eligible", "promo_terms_version", "marketing_consent", "marketing_consent_at", "campaign_id", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "landing_path", "status"];
const CONSULT_COLS = ["created_at", "full_name", "email", "phone", "country", "company", "music_role", "plan_interest", "request_type", "preferred_contact_method", "meeting_preference", "requirements", "campaign_id", "utm_source", "utm_medium", "utm_campaign", "status"];

/** Super Admin only. Reads with the caller's own session, so RLS also enforces the role. */
export const listCampaignRecords = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: ok } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" });
    if (!ok) throw new Error("Forbidden");
    const [f, c] = await Promise.all([
      context.supabase.from("founding_user_registrations").select(FOUNDING_COLS.join(",")).order("registered_at", { ascending: false }).limit(5000),
      context.supabase.from("consultation_requests").select(CONSULT_COLS.join(",")).order("created_at", { ascending: false }).limit(5000),
    ]);
    if (f.error || c.error) throw new Error("Could not load campaign records.");
    const { toCsv } = await import("./campaign.core");
    const founding = (f.data ?? []) as unknown as Row[];
    const consultations = (c.data ?? []) as unknown as Row[];
    return {
      founding, consultations,
      foundingCsv: toCsv(FOUNDING_COLS, founding),
      consultationsCsv: toCsv(CONSULT_COLS, consultations),
    };
  });
