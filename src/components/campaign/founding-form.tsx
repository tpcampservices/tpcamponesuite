import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2 } from "lucide-react";
import { registerFoundingUser } from "@/lib/campaign.functions";
import { foundingSchema, readUtm } from "@/lib/campaign.core";

const field = "w-full rounded-lg border border-input bg-surface px-3 py-2.5 text-sm outline-hidden focus:border-primary";
const AST = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Puerto_Rico", dateStyle: "long", timeStyle: "short" });

export function FoundingForm() {
  const [error, setError] = useState<string | null>(null);
  const register = useServerFn(registerFoundingUser);
  const m = useMutation({ mutationFn: register });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    const parsed = foundingSchema.safeParse({
      fullName: g("fullName"), email: g("email"), country: g("country"), musicRole: g("musicRole"),
      marketingConsent: f.get("marketingConsent") === "on", promoTermsAccepted: f.get("promoTermsAccepted") === "on",
      landingPath: window.location.pathname, utm: readUtm(window.location.search),
    });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Please check the form."); return; }
    m.mutate({ data: parsed.data }, {
      onSuccess: (r) => {
        if (!r.ok) setError(r.reason === "duplicate" ? "This email address is already registered as a Founding User." : "We couldn't complete your registration just now. Please try again shortly.");
      },
      onError: () => setError("We couldn't complete your registration just now. Please try again shortly."),
    });
  }

  if (m.data?.ok) {
    const six = m.data.offerType === "founding_6_months";
    return (
      <div className="panel p-7 text-center" role="status">
        <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
        <h3 className="mt-4 text-xl font-semibold">You're registered</h3>
        <p className="mt-2 text-sm text-muted-foreground">Registered {AST.format(new Date(m.data.registeredAt))} AST.</p>
        <p className="mt-3 text-sm">{six ? "Your registration qualifies for the 6-month Founding User trial with Enhanced Access, subject to final licensing verification and publication approval." : "The Founding User period has closed; your registration qualifies for the standard 30-day trial with Starter allowances."} Your trial begins at your first successful desktop activation.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="panel space-y-3 p-6 sm:p-7">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Full name *<input name="fullName" required maxLength={120} autoComplete="name" className={field} /></label>
        <label className="text-sm">Email *<input name="email" type="email" required maxLength={255} autoComplete="email" className={field} /></label>
        <label className="text-sm">Country<input name="country" maxLength={80} autoComplete="country-name" className={field} /></label>
        <label className="text-sm">Your role in music<input name="musicRole" maxLength={80} placeholder="e.g. Independent artist" className={field} /></label>
      </div>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="promoTermsAccepted" className="mt-1 accent-primary" /><span>I accept the Founding User promotional terms * — <span className="text-muted-foreground">the offer is subject to final approval; trials start at first successful desktop activation; registering does not create an account or licence.</span></span></label>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="marketingConsent" className="mt-1 accent-primary" /><span>Send me OneSuite launch news and updates by email (optional). <span className="text-muted-foreground">You can withdraw at any time. This does not affect your offer.</span></span></label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <button type="submit" disabled={m.isPending} className="w-full rounded-lg bg-primary px-4 py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-glow)] disabled:opacity-60">{m.isPending ? "Registering…" : "Claim My Founding User Trial"}</button>
      <p className="text-xs text-muted-foreground">No account needed. See our <a href="/privacy" className="underline">Privacy Policy</a>.</p>
    </form>
  );
}
