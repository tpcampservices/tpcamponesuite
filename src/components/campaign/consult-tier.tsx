import { ConsultationDialog } from "./consultation-dialog";

/** Pro / Institutional public presentation: no public price, consultation CTAs only. */
export const CONSULT_TIERS = {
  pro: { headline: "LET'S TALK", primary: { label: "Request a Call", type: "request_call" }, secondary: { label: "Book a Consultation", type: "book_consultation" } },
  institutional: { headline: "LET'S CONNECT", primary: { label: "Request a Meeting", type: "request_meeting" }, secondary: { label: "Contact Our Team", type: "contact_team" } },
} as const;

export function ConsultTierButtons({ plan }: { plan: "pro" | "institutional" }) {
  const t = CONSULT_TIERS[plan];
  return (
    <div className="mt-auto grid gap-2 pt-6">
      <ConsultationDialog plan={plan} requestType={t.primary.type}>
        <button type="button" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">{t.primary.label}</button>
      </ConsultationDialog>
      <ConsultationDialog plan={plan} requestType={t.secondary.type}>
        <button type="button" className="rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground hover:border-primary">{t.secondary.label}</button>
      </ConsultationDialog>
    </div>
  );
}
