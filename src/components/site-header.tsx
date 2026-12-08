import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Menu } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-session";
import { ThemeToggle } from "@/components/theme-toggle";

const navItems: { to: string; label: string; exact?: boolean }[] = [
  { to: "/", label: "Home", exact: true },
  { to: "/applications", label: "Applications" },
  { to: "/solutions", label: "Solutions" },
  { to: "/pricing", label: "Pricing" },
  { to: "/downloads", label: "Downloads" },
  { to: "/resources", label: "Resources" },
  { to: "/support", label: "Support" },
  { to: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const { user, loading } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/logo.png" alt="TP-CAMP Services logo" className="h-9 w-9 rounded-md dark:invert" />
          <span className="font-mono text-sm font-semibold tracking-[0.2em] text-foreground max-[360px]:hidden">
            TP-CAMP
          </span>
        </Link>

        <nav className="hidden items-center gap-0.5 text-sm lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={item.exact ? { exact: true } : undefined}
              className="rounded-md px-2 py-2 text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "text-foreground" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle /><Link to="/coming-soon" className="hidden rounded-lg border border-primary/60 px-4 py-2.5 text-xs font-semibold text-primary xl:inline-flex">Founding User</Link>
          {!loading && user ? (
            <>
              <Link
                to="/account"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                My Account
              </Link>
              <button
                onClick={handleSignOut}
                aria-label="Sign out"
                className="rounded-lg border border-border p-2 text-muted-foreground transition-colors hover:text-foreground"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              My Account
            </Link>
          )}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle navigation"
            className="rounded-lg border border-border p-2 text-muted-foreground lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-border/60 px-5 py-3 lg:hidden">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className="block rounded-md px-2 py-2 text-sm text-muted-foreground hover:text-foreground"
              activeProps={{ className: "text-foreground" }}
              activeOptions={item.exact ? { exact: true } : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return <footer className="border-t border-border bg-surface px-5 pt-14 pb-7"><div className="mx-auto max-w-7xl"><div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4"><div><p className="font-mono text-sm font-semibold tracking-[0.2em]">TP-CAMP ONESUITE</p><p className="mt-4 text-sm leading-relaxed text-muted-foreground">Your music business, connected.<br />One professional desktop suite.</p><p className="mt-5 text-xs text-muted-foreground">Built in Trinidad and Tobago.<br />For the Caribbean and the world.</p></div><div><h2 className="text-sm font-semibold">Applications</h2><div className="mt-4 space-y-3 text-sm text-muted-foreground">{[{slug: "catalogue", name: "Catalogue"}, {slug: "split-sheets", name: "Split Sheets"}, {slug: "operations", name: "Operations Hub"}, {slug: "finance", name: "Finance"}, {slug: "invoice", name: "Invoice"}].map(app => <Link key={app.slug} to="/applications/$app" params={{ app: app.slug }} className="block hover:text-primary">{app.name}</Link>)}</div></div><div><h2 className="text-sm font-semibold">Explore & support</h2><div className="mt-4 space-y-3 text-sm text-muted-foreground"><Link to="/about" className="block">About TP-CAMP</Link><Link to="/pricing" className="block">Pricing</Link><Link to="/downloads" className="block">Downloads</Link><Link to="/resources" className="block">Resources</Link><Link to="/support" className="block">Support</Link><Link to="/contact" className="block">Contact us</Link></div></div><nav aria-label="Legal"><h2 className="text-sm font-semibold">Legal & policies</h2><div className="mt-4 space-y-3 text-sm text-muted-foreground"><Link to="/privacy" className="block">Privacy Policy</Link><Link to="/terms" className="block">Terms & Conditions</Link><Link to="/software-licence" className="block">Software Licence Agreement</Link><Link to="/cookies" className="block">Cookie Policy</Link><Link to="/refunds" className="block">Refund Policy</Link><Link to="/legal" className="block">All policies</Link></div></nav></div><div className="mt-12 flex flex-wrap justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground"><p>TP-CAMP OneSuite · Music business software</p><p>Fixed-term licences. Manual renewal. No automatic charges.</p></div></div></footer>;
}
