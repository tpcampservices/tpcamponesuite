import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Lock,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { useTheme } from "@/components/theme-provider";
import { suiteApps, BETA_LABEL } from "@/lib/tiers";
import { getMyAccount } from "@/lib/account.functions";
import { getAccessState } from "@/lib/billing.functions";
import { createAppLaunch } from "@/lib/sso.functions";
import { getMyDashboardWorkspace } from "@/lib/workspace.functions";
import { APP_ACCESS_LABELS } from "@/lib/permissions";
import { activeReminder, daysUntil, formatMoney, type Currency } from "@/lib/plans";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Your TP-CAMP OneSuite Dashboard — Access & Apps" },
      {
        name: "description",
        content:
          "Manage your TP-CAMP OneSuite access period, renew manually and open every application included in your plan.",
      },
      { property: "og:title", content: "TP-CAMP OneSuite Dashboard" },
      { property: "og:description", content: "Access status, billing history and app links." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

const formatDate = (value: string | number) =>
  new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

function DashboardPage() {
  const launchApp = useServerFn(createAppLaunch);
  const { theme } = useTheme();
  const [launching, setLaunching] = useState<string | null>(null);

  const openApp = async (slug: string) => {
    setLaunching(slug);
    // Open one placeholder tab synchronously (popup blockers require the
    // window.open call to happen inside the click handler). No `noopener`
    // here — it makes the browser return a null handle, leaving a stranded
    // blank tab. We sever the opener reference manually right after.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const res = await launchApp({ data: { appSlug: slug, theme } });
      if (res.url) {
        if (tab) tab.location.href = res.url;
        else window.location.href = res.url;
      } else {
        tab?.close();
        toast.error("Your access period is not active yet.");
      }
    } catch {
      tab?.close();
      toast.error("Could not open that app. Please try again.");
    } finally {
      setLaunching(null);
    }
  };

  const fetchAccount = useServerFn(getMyAccount);
  const fetchAccess = useServerFn(getAccessState);
  const fetchWorkspace = useServerFn(getMyDashboardWorkspace);

  const { data: account } = useQuery({ queryKey: ["account"], queryFn: () => fetchAccount() });
  const { data: workspaceData, isLoading: workspaceLoading } = useQuery({
    queryKey: ["dashboard-workspace"],
    queryFn: () => fetchWorkspace(),
  });
  const shouldLoadBilling =
    workspaceData !== undefined && (workspaceData.workspace === null || workspaceData.canManageBilling);
  const { data, isLoading: billingLoading } = useQuery({
    queryKey: ["access-state"],
    queryFn: () => fetchAccess({}),
    enabled: shouldLoadBilling,
  });

  const isSuperAdmin = Boolean(account?.isSuperAdmin);
  const entitlement = data?.entitlement ?? null;
  const orders = data?.orders ?? [];
  const usage = data?.usage ?? [];
  const isTeamMember = Boolean(workspaceData?.workspace && !workspaceData.canManageBilling);
  const workspacePlan = workspaceData?.plan ?? null;
  const workspaceApps = workspaceData?.apps ?? [];
  const isLoading = workspaceLoading || (shouldLoadBilling && billingLoading);

  const hasAccess =
    isSuperAdmin || entitlement?.status === "active" || workspaceApps.some((app) => app.authorized);
  const expired = entitlement?.status === "expired";
  const remaining = daysUntil(entitlement?.expiryDate);
  const reminder =
    entitlement?.status === "active"
      ? activeReminder(entitlement.expiryDate, entitlement.billingPeriod)
      : null;

  const statusLabel = isSuperAdmin
    ? "Active (super admin)"
    : entitlement?.status === "active"
      ? "Active"
      : expired
        ? "Expired — renew to restore access"
        : "No access period yet";
  const statusTone: "good" | "warn" | "muted" = hasAccess ? "good" : expired ? "warn" : "muted";

  // Application visibility follows the workspace resolver, not "the plan is
  // active": entitlement ∩ member app access ∩ role permissions.
  const appResult = (slug: string) => workspaceApps.find((app) => app.slug === slug);
  const canOpen = (slug: string) => {
    const result = appResult(slug);
    return result ? result.authorized : hasAccess;
  };
  const unlockedCount = workspaceApps.length
    ? workspaceApps.filter((app) => app.authorized).length
    : hasAccess
      ? suiteApps.length
      : 0;
  const displayedPlan = isTeamMember ? (workspacePlan?.name ?? "None") : isSuperAdmin ? "All plans" : (entitlement?.planName ?? "None");
  const displayedStatus = isTeamMember ? "Access provided by your workspace" : statusLabel;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 pt-16 pb-16">
        <p className="eyebrow">{BETA_LABEL} · Your account</p>
        <h1 className="mt-4 text-4xl font-semibold">Dashboard</h1>
        {isSuperAdmin && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-accent/50 px-4 py-1.5 text-sm text-accent">
            <ShieldCheck className="h-4 w-4" /> Super admin — full suite unlocked
          </p>
        )}

        {/* Access state strip — the same status every suite app reads */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-1.5 text-sm">
            <span className="text-muted-foreground">Plan</span>
            <strong className="font-medium">
              {displayedPlan}
            </strong>
          </span>
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm ${
              statusTone === "good"
                ? "border-accent/50 text-accent"
                : statusTone === "warn"
                  ? "border-destructive/50 text-destructive"
                  : "border-border text-muted-foreground"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {displayedStatus}
          </span>
          {isTeamMember ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-1.5 text-sm">
              <span className="text-muted-foreground">Role</span>
              <strong className="font-medium">{workspaceData?.membership?.roleName ?? "Member"}</strong>
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-1.5 text-sm">
              <CalendarClock className="h-4 w-4 text-accent" />
              <span className="text-muted-foreground">Access expires</span>
              <strong className="font-medium">
                {entitlement?.expiryDate ? formatDate(entitlement.expiryDate) : "—"}
              </strong>
            </span>
          )}
          <Link
            to="/team"
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm transition-colors hover:border-accent/60"
          >
            Team &amp; access
          </Link>
          {isSuperAdmin && (
            <>
              <Link
                to="/admin/settings"
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm transition-colors hover:border-accent/60"
              >
                PayPal settings
              </Link>
              <Link
                to="/admin/webhooks"
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm transition-colors hover:border-accent/60"
              >
                Webhook log
              </Link>
              <Link
                to="/admin/paywise"
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm transition-colors hover:border-accent/60"
              >
                PayWise diagnostics
              </Link>
              <Link
                to="/admin/users"
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-1.5 text-sm transition-colors hover:border-accent/60"
              >
                Customer accounts
              </Link>
            </>
          )}
        </div>

        {isLoading && <p className="mt-6 text-sm text-muted-foreground">Loading your access…</p>}

        {!isTeamMember && reminder && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent/40 bg-accent/10 p-4 text-sm">
            <p className="inline-flex items-center gap-2">
              <CalendarClock className="h-4 w-4 shrink-0 text-accent" />
              {reminder.message}
            </p>
            <Link
              to="/pricing"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Renew now
            </Link>
          </div>
        )}

        {!isTeamMember && expired && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
            <p className="inline-flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
              Your access period ended{" "}
              {entitlement?.expiryDate ? `on ${formatDate(entitlement.expiryDate)}` : ""}. Your data
              is safe — renew to unlock the apps again.
            </p>
            <Link
              to="/pricing"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Renew access
            </Link>
          </div>
        )}

        {/* A verified account with no access record yet — a calm, professional state. */}
        {!isLoading && !isTeamMember && !hasAccess && !expired && (
          <div className="mt-6 rounded-lg border border-border bg-surface p-5 text-sm">
            <p className="font-medium">
              Your OneSuite account has been created successfully.
            </p>
            <p className="mt-2 text-muted-foreground">
              Access has not yet been activated. Please contact your administrator or complete your
              subscription when payment becomes available.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                to="/pricing"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                See plans
              </Link>
              <Link
                to="/contact"
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:border-accent/60"
              >
                Contact TP-CAMP
              </Link>
            </div>
          </div>
        )}

        {isTeamMember && (
          <section className="panel mt-8 p-7">
            <p className="eyebrow">Workspace access</p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-5">
              <div>
                <h2 className="text-2xl font-semibold">{workspaceData?.workspace?.name}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {workspacePlan?.name ? `${workspacePlan.name} Plan` : "Workspace plan"}
                </p>
              </div>
              <div className="text-sm sm:text-right">
                <p><span className="text-muted-foreground">Role:</span> {workspaceData?.membership?.roleName ?? "Member"}</p>
                <p className="mt-1 text-accent">Access provided by your workspace</p>
              </div>
            </div>
          </section>
        )}

        {!isTeamMember && <section className="panel mt-8 p-7">
          <h2 className="text-lg font-semibold">Access &amp; billing</h2>

          <div className="mt-5 grid gap-5 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface p-5">
              <p className="eyebrow">Access status</p>
              <p className="mt-2 text-sm">{statusLabel}</p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-5">
              <p className="eyebrow">Access period</p>
              <p className="mt-2 text-sm">
                {entitlement?.startDate ? formatDate(entitlement.startDate) : "—"} →{" "}
                {entitlement?.expiryDate ? formatDate(entitlement.expiryDate) : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-5">
              <p className="eyebrow">Days remaining</p>
              <p className="mt-2 text-sm">
                {remaining !== null && remaining > 0 ? `${remaining} days` : hasAccess ? "—" : "0"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface p-5">
              <p className="eyebrow">Apps unlocked</p>
              <p className="mt-2 text-sm">
                {unlockedCount > 0 ? `${unlockedCount} of ${suiteApps.length} apps` : "None yet"}
              </p>
            </div>
          </div>

          {entitlement?.planId && (
            <>
              <h3 className="mt-8 text-sm font-semibold">Plan allowances</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {usage.map((u) => (
                  <div key={u.metric} className="rounded-lg border border-border bg-surface p-4">
                    <p className="text-xs text-muted-foreground">{u.label}</p>
                    <p className="mt-1 text-sm">
                      <strong>{u.used.toLocaleString()}</strong> / {u.limit.toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}

          <h3 className="mt-8 inline-flex items-center gap-2 text-sm font-semibold">
            <Receipt className="h-4 w-4 text-accent" /> Payment history &amp; receipts
          </h3>
          {orders.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No payments yet. Choose a plan to activate your first access period.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="text-xs text-muted-foreground uppercase">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 font-medium">Plan</th>
                    <th className="py-2 pr-4 font-medium">Amount</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Access period</th>
                    <th className="py-2 font-medium">Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id} className="border-t border-border/70">
                      <td className="py-2.5 pr-4">{formatDate(o.paidAt ?? o.createdAt)}</td>
                      <td className="py-2.5 pr-4 capitalize">
                        {o.planId} · {o.billingPeriod === "monthly" ? "1 month" : "12 months"}
                      </td>
                      <td className="py-2.5 pr-4">
                        {formatMoney(o.currency as Currency, o.total)}
                      </td>
                      <td className="py-2.5 pr-4 capitalize">{o.status}</td>
                      <td className="py-2.5 pr-4">
                        {o.accessStart && o.accessExpiry
                          ? `${formatDate(o.accessStart)} → ${formatDate(o.accessExpiry)}`
                          : "—"}
                      </td>
                      <td className="py-2.5 font-mono text-xs break-all text-muted-foreground">
                        {o.reference ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4">
            <p className="text-sm text-muted-foreground">
              TP-CAMP never charges you automatically. Renew early and any unused days are added on
              top of your new period.
            </p>
            <Link
              to="/pricing"
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:border-accent/60"
            >
              {hasAccess ? "Renew or change plan" : "Choose a plan"}
            </Link>
          </div>
        </section>}

        <section className="panel mt-8 flex flex-wrap items-center justify-between gap-5 p-7">
          <div>
            <h2 className="text-lg font-semibold">Contract builder</h2>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">
              Generate Trinidad and Tobago agreements from seven vetted templates, pre-filled from
              your business profile.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/business-profile"
              className="rounded-lg border border-border px-5 py-3 text-sm font-medium transition-colors hover:border-accent/60"
            >
              Business profile
            </Link>
            <Link
              to="/registrations"
              className="rounded-lg border border-border px-5 py-3 text-sm font-medium transition-colors hover:border-accent/60"
            >
              Rights registrations
            </Link>
            <Link
              to="/contracts"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
            >
              Open contract builder <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <h2 className="mt-10 text-lg font-semibold">Your applications</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {suiteApps.map((app) =>
            canOpen(app.slug) ? (
              <button
                key={app.url}
                type="button"
                onClick={() => openApp(app.slug)}
                disabled={launching === app.slug}
                className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-4 text-left transition-colors hover:border-accent/60 disabled:opacity-60"
              >
                <span>
                  <span className="block text-sm font-medium">{app.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {launching === app.slug
                      ? "Signing you in…"
                      : isTeamMember
                        ? `${APP_ACCESS_LABELS[appResult(app.slug)?.accessLevel ?? "no_access"]} access`
                        : app.blurb}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-accent" />
              </button>
            ) : (
              <div
                key={app.url}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-surface/50 px-4 py-4 opacity-70"
              >
                <span>
                  <span className="block text-sm font-medium">{app.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {isTeamMember ? "Not available" : hasAccess ? "Not included in your access" : app.blurb}
                  </span>
                </span>
                <Lock className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
            ),
          )}
        </div>

        <p className="mt-8 text-sm text-muted-foreground">
          Want the full feature list?{" "}
          <Link to="/compare" className="text-accent">
            See everything included
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
