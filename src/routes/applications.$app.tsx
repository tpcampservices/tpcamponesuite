import { createFileRoute, notFound, redirect, Link } from "@tanstack/react-router";
import { Check, ArrowRight } from "lucide-react";
import { MarketingShell, DesktopPreview, SectionIntro, TrialLink, ClosingCta } from "@/components/desktop/marketing";
import { desktopProducts, marketingHead } from "@/lib/desktop-marketing";
export const Route = createFileRoute("/applications/$app")({
  loader: ({ params }) => {
    if (params.app === "split-sheets") {
      throw redirect({ to: "/applications/$app", params: { app: "catalogue" }, hash: "features" });
    }
    const index = desktopProducts.findIndex(product => product.slug === params.app);
    if (index < 0) throw notFound();
    return index;
  },
  head: ({ loaderData }) => {
    const product = loaderData === undefined ? undefined : desktopProducts[loaderData];
    return marketingHead(product?.name ?? "Application not found", product?.summary ?? "Explore the TP-CAMP OneSuite desktop applications.");
  },
  errorComponent: () => <MarketingShell><section className="commercial-section"><h1 className="text-3xl">This application page couldn’t load.</h1><Link to="/applications/" className="mt-5 block text-primary">Browse applications</Link></section></MarketingShell>,
  notFoundComponent: () => <MarketingShell><section className="commercial-section"><h1 className="text-3xl">Application not found</h1><Link to="/applications/" className="mt-5 block text-primary">Browse applications</Link></section></MarketingShell>,
  component: ProductPage,
});
function ProductPage() { const product = desktopProducts[Route.useLoaderData()]!; const Icon = product.icon; return <MarketingShell><section className="commercial-section pb-10"><Link to="/applications/" className="text-sm text-muted-foreground">← All applications</Link><div className="mt-10 grid gap-10 lg:grid-cols-2 lg:items-center"><div><Icon className="h-10 w-10 text-primary" /><p className="eyebrow mt-6">{product.name}</p><h1 className="mt-5 text-4xl leading-tight font-semibold sm:text-5xl">{product.summary}</h1><p className="mt-5 text-lg leading-relaxed text-muted-foreground">{product.purpose}</p><div className="mt-8 flex flex-wrap gap-4"><TrialLink /><Link to="/pricing" className="inline-flex items-center gap-2 text-sm font-semibold">View Pricing<ArrowRight className="h-4 w-4" /></Link></div></div><div><DesktopPreview /></div></div><p className="mt-8 rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground">The Catalog mockup uses sample data. Desktop screenshots will be added with the approved product assets.</p></section><section id="features" className="commercial-section scroll-mt-24"><SectionIntro eyebrow="Feature overview" title={`What you can do in ${product.name}`} /><div className="grid gap-5 md:grid-cols-3">{product.features.map(feature => <article key={feature} className="rounded-xl border border-border bg-card p-7"><Check className="h-6 w-6 text-primary" /><h3 className="mt-5 text-lg font-semibold">{feature}</h3></article>)}</div></section><section className="border-y border-border bg-surface"><div className="commercial-section grid gap-12 md:grid-cols-2"><div><SectionIntro eyebrow="Built for real work" title="Designed for your music business." /><ul className="space-y-5 text-muted-foreground">{product.uses.map(use => <li key={use} className="flex gap-3"><Check className="h-5 w-5 shrink-0 text-primary" />{use}</li>)}</ul></div><div><SectionIntro eyebrow="Better together" title="Part of the bigger picture.">{product.connects}</SectionIntro><Link to="/applications/" className="mt-6 inline-flex items-center gap-2 text-sm text-primary">Explore all five applications<ArrowRight className="h-4 w-4" /></Link></div></div></section><ClosingCta /></MarketingShell>; }
