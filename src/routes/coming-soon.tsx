import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Monitor } from "lucide-react";
import { MarketingShell } from "@/components/desktop/marketing";
import { Countdown } from "@/components/campaign/countdown";
import { FoundingForm } from "@/components/campaign/founding-form";
import { LAUNCH_MS, PROMO_DEADLINE_MS, FOUNDING_ALLOWANCE_LINES } from "@/lib/campaign.core";
import { desktopProducts, marketingHead } from "@/lib/desktop-marketing";

export const Route = createFileRoute("/coming-soon")({
  head: () => marketingHead("The Next Generation — Coming 4 January 2027", "TP-CAMP OneSuite launches 4 January 2027. Register as a Founding User by 3 January 2027, 11:59 PM AST for 6 months free, subject to approval."),
  component: ComingSoonPage,
});

function ComingSoonPage() {
  return (
    <MarketingShell>
      <section className="commercial-hero overflow-hidden px-5 pt-16 pb-16 text-center sm:pt-24">
        <div className="mx-auto max-w-4xl">
          <p className="eyebrow inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/5 px-4 py-2"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />TP-CAMP OneSuite — The Next Generation</p>
          <h1 className="mt-7 text-4xl leading-[1.08] font-semibold tracking-tight sm:text-6xl">The Next Generation of<br /><span className="holo-text">Music Business Management.</span></h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">Five Applications. One Powerful Workspace.</p>
          <p className="mt-2 font-display text-sm tracking-[0.25em] text-sky uppercase">One Suite. Endless Possibilities.</p>
          <div className="mx-auto mt-12 max-w-2xl">
            <p className="mb-4 font-mono text-xs tracking-widest text-muted-foreground uppercase">Official launch · 4 January 2027 · AST (UTC-4)</p>
            <Countdown targetMs={LAUNCH_MS} label="Time until official launch" />
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-surface px-5 py-16">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-start">
          <div>
            <p className="eyebrow">Founding User campaign</p>
            <h2 className="mt-4 text-3xl font-semibold sm:text-5xl"><span className="text-primary">6 MONTHS FREE</span><br />Exclusive Founding User Trial</h2><p className="mt-3 font-semibold text-foreground">Founding User Enhanced Access package</p>
            <p className="mt-5 text-muted-foreground">Register before <strong className="text-foreground">3 January 2027, 11:59 PM AST (UTC-4)</strong> to qualify. Founding Users receive our enhanced-access allowances; after the deadline, the standard 30-day trial uses Starter allowances. Both trial periods begin at your first successful authorised desktop activation — not when you register.</p>
            <div className="mt-8 rounded-xl border border-border bg-card p-5">
              <p className="mb-3 font-mono text-xs tracking-widest text-muted-foreground uppercase">Founding User registration closes in</p>
              <Countdown targetMs={PROMO_DEADLINE_MS} label="Time until Founding User registration deadline" />
            </div>
            <ul className="mt-8 space-y-3 text-sm">
              {[...FOUNDING_ALLOWANCE_LINES, "No account needed to join the list", "No automatic charges — the trial never becomes a paid licence on its own"].map((t) => <li key={t} className="flex gap-3"><Check className="h-5 w-5 shrink-0 text-primary" />{t}</li>)}
            </ul>
            <p className="mt-6 text-xs text-muted-foreground">The promotional offer remains subject to final licensing verification and publication approval. Campaign ONESUITE-LAUNCH-2027.</p>
          </div>
          <FoundingForm />
        </div>
      </section>

      <section className="commercial-section">
        <p className="eyebrow">The suite</p>
        <h2 className="mt-4 text-3xl font-semibold">Five applications. One unified desktop suite.</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {desktopProducts.map((p) => <Link key={p.slug} to="/applications/$app" params={{ app: p.slug }} className="rounded-xl border border-border bg-card p-5 hover:border-primary/60"><p.icon className="h-6 w-6 text-primary" /><p className="mt-4 font-semibold">{p.short}</p><p className="mt-2 text-xs text-muted-foreground">{p.summary}</p></Link>)}
        </div>
        <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><Monitor className="h-4 w-4" />Windows and macOS are target platforms; installers will be published only once releases are verified.</p>
      </section>
    </MarketingShell>
  );
}
