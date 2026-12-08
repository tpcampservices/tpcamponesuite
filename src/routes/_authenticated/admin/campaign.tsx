import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, RefreshCw } from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { listCampaignRecords } from "@/lib/campaign.functions";

export const Route = createFileRoute("/_authenticated/admin/campaign")({
  head: () => ({
    meta: [
      { title: "Founding Users & Consultations — TP-CAMP OneSuite Admin" },
      { name: "description", content: "Super Admin view of Founding User registrations and consultation requests." },
      { property: "og:title", content: "Campaign registrations" },
      { property: "og:description", content: "Founding User registrations and consultation requests." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CampaignAdminPage,
});

function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CampaignAdminPage() {
  const fetchRecords = useServerFn(listCampaignRecords);
  const { data, error, isFetching, refetch } = useQuery({ queryKey: ["campaign-records"], queryFn: () => fetchRecords() });
  const stamp = new Date().toISOString().slice(0, 10);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 pt-16 pb-16">
        <p className="eyebrow">Admin · ONESUITE-LAUNCH-2027</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-4xl font-semibold">Campaign registrations</h1>
          <button onClick={() => refetch()} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm"><RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /> Refresh</button>
        </div>
        {error && <p className="mt-6 rounded-lg border border-destructive/40 p-4 text-sm text-destructive">You don't have access to these records.</p>}
        {data && (
          <>
            <section className="mt-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Founding Users ({data.founding.length})</h2>
                <button onClick={() => download(`founding-users-${stamp}.csv`, data.foundingCsv)} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><Download className="h-4 w-4" />Export CSV</button>
              </div>
              <div className="panel mt-4 overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead><tr className="border-b border-border text-left text-muted-foreground">{["Registered (UTC)", "Email", "Name", "Offer", "Marketing consent", "Source"].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
                  <tbody>{data.founding.map((r) => <tr key={String(r["email"])} className="border-b border-border/50"><td className="p-3 font-mono text-xs">{String(r["registered_at"] ?? "")}</td><td className="p-3">{String(r["email"] ?? "")}</td><td className="p-3">{String(r["full_name"] ?? "")}</td><td className="p-3">{r["offer_type"] === "founding_6_months" ? "6 months · Growth (Enhanced Access)" : "30 days · Starter"}</td><td className="p-3">{r["marketing_consent"] ? "Yes" : "No"}</td><td className="p-3 text-xs">{String(r["utm_source"] ?? "—")}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <section className="mt-12">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Consultation requests ({data.consultations.length})</h2>
                <button onClick={() => download(`consultation-requests-${stamp}.csv`, data.consultationsCsv)} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"><Download className="h-4 w-4" />Export CSV</button>
              </div>
              <div className="panel mt-4 overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead><tr className="border-b border-border text-left text-muted-foreground">{["Received (UTC)", "Name", "Email", "Package", "Request", "Contact by", "Requirements"].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
                  <tbody>{data.consultations.map((r, i) => <tr key={i} className="border-b border-border/50 align-top"><td className="p-3 font-mono text-xs">{String(r["created_at"] ?? "")}</td><td className="p-3">{String(r["full_name"] ?? "")}</td><td className="p-3">{String(r["email"] ?? "")}</td><td className="p-3 capitalize">{String(r["plan_interest"] ?? "")}</td><td className="p-3">{String(r["request_type"] ?? "").replace(/_/g, " ")}</td><td className="p-3">{String(r["preferred_contact_method"] ?? "").replace(/_/g, " ")}</td><td className="max-w-xs p-3 text-xs text-muted-foreground">{String(r["requirements"] ?? "")}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
