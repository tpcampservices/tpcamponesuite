import { describe, expect, it, vi } from "vitest";
import { CAMPAIGN_ID, LAUNCH_MS, PROMO_DEADLINE_MS, consultationSchema, countdownTo, foundingSchema, isCheckoutAllowed, offerFor, readUtm, toCsv } from "./campaign.core";

describe("promotional deadline (3 Jan 2027 11:59 PM AST = UTC-4)", () => {
  it("deadline is 4 Jan 2027 03:59:59.999 UTC", () => expect(new Date(PROMO_DEADLINE_MS).toISOString()).toBe("2027-01-04T03:59:59.999Z"));
  it("launch is 4 Jan 2027 00:00 AST", () => expect(new Date(LAUNCH_MS).toISOString()).toBe("2027-01-04T04:00:00.000Z"));
  it("registration at 11:59 PM AST qualifies for 6 months", () => expect(offerFor(Date.parse("2027-01-03T23:59:30-04:00"))).toBe("founding_6_months"));
  it("registration at midnight AST gets the 30-day trial", () => expect(offerFor(Date.parse("2027-01-04T00:00:00-04:00"))).toBe("standard_30_days"));
  it("11:30 PM on 3 Jan in UTC is still eligible (it is 7:30 PM AST)", () => expect(offerFor(Date.parse("2027-01-03T23:30:00Z"))).toBe("founding_6_months"));
  it("deadline and launch countdowns are distinct", () => expect(LAUNCH_MS).toBeGreaterThan(PROMO_DEADLINE_MS));
});

describe("countdown", () => {
  it("splits remaining time", () => expect(countdownTo(LAUNCH_MS, LAUNCH_MS - (86400 + 3661) * 1000)).toEqual({ days: 1, hours: 1, minutes: 1, seconds: 1, done: false }));
  it("stops at zero after launch", () => expect(countdownTo(LAUNCH_MS, LAUNCH_MS + 5000).done).toBe(true));
});

describe("public checkout policy", () => {
  const none = { isSuperAdmin: false, hasPaidOrderForPlan: false };
  it("Starter is self-service", () => expect(isCheckoutAllowed("starter", none)).toBe(true));
  it.each(["growth", "pro", "institutional"] as const)("%s is blocked for a new public buyer", (p) => expect(isCheckoutAllowed(p, none)).toBe(false));
  it("existing customer may renew the same package", () => expect(isCheckoutAllowed("pro", { ...none, hasPaidOrderForPlan: true })).toBe(true));
  it("Super Admin may arrange a consultative sale", () => expect(isCheckoutAllowed("institutional", { ...none, isSuperAdmin: true })).toBe(true));
});

describe("founding registration validation", () => {
  const base = { fullName: "Kai Nova", email: " Kai@Example.com ", marketingConsent: false, promoTermsAccepted: true };
  it("normalises email", () => expect(foundingSchema.parse(base).email).toBe("kai@example.com"));
  it("requires promotional terms", () => expect(() => foundingSchema.parse({ ...base, promoTermsAccepted: false })).toThrow());
  it("keeps marketing consent separate from terms", () => expect(foundingSchema.parse(base).marketingConsent).toBe(false));
  it("rejects invalid email", () => expect(() => foundingSchema.parse({ ...base, email: "nope" })).toThrow());
});

describe("consultation validation", () => {
  const base = { fullName: "A", email: "a@b.co", planInterest: "pro", requestType: "request_call", preferredContactMethod: "email", requirements: "Label with 40 artists" };
  it("accepts Pro/Institutional", () => expect(consultationSchema.parse(base).planInterest).toBe("pro"));
  it("rejects Starter/Growth", () => { expect(() => consultationSchema.parse({ ...base, planInterest: "starter" })).toThrow(); expect(() => consultationSchema.parse({ ...base, planInterest: "growth" })).toThrow(); });
  it("requires requirements", () => expect(() => consultationSchema.parse({ ...base, requirements: " " })).toThrow());
});

describe("attribution and export", () => {
  it("reads only UTM keys", () => expect(readUtm("?utm_source=ig&x=1&utm_campaign=launch")).toEqual({ utm_source: "ig", utm_campaign: "launch" }));
  it("campaign id", () => expect(CAMPAIGN_ID).toBe("ONESUITE-LAUNCH-2027"));
  it("CSV escapes quotes and neutralises formulas", () => expect(toCsv(["a", "b"], [{ a: '=SUM(1)', b: 'x,"y"' }])).toBe('a,b\r\n\'=SUM(1),"x,""y"""'));
});

vi.mock("@/integrations/supabase/client.server", () => {
  const state = { count: 0 };
  const q: any = { select: () => q, eq: () => q, then: (r: any) => r({ count: state.count, error: null }) };
  return { supabaseAdmin: { from: () => q }, __state: state };
});
describe("server checkout guard", () => {
  const ctx = (admin: boolean) => ({ userId: "u1", supabase: { rpc: async () => ({ data: admin, error: null }) } });
  it("refuses Pro for a non-admin with no prior Pro order", async () => {
    const { assertPlanCheckoutAllowed } = await import("./checkout-policy.server");
    await expect(assertPlanCheckoutAllowed(ctx(false), "pro")).rejects.toThrow(/consultation/);
  });
  it("allows Starter", async () => {
    const { assertPlanCheckoutAllowed } = await import("./checkout-policy.server");
    await expect(assertPlanCheckoutAllowed(ctx(false), "starter")).resolves.toBeUndefined();
  });
  it("allows renewal when a paid order on that plan exists", async () => {
    const mod: any = await import("@/integrations/supabase/client.server");
    mod.__state.count = 1;
    const { assertPlanCheckoutAllowed } = await import("./checkout-policy.server");
    await expect(assertPlanCheckoutAllowed(ctx(false), "growth")).resolves.toBeUndefined();
    mod.__state.count = 0;
  });
});

import { packageFor } from "./campaign.core";
describe("trial packages (management amendment)", () => {
  it("Founding Users get Growth allowances", () => {
    const p = packageFor("founding_6_months");
    expect(p.packageKey).toBe("growth");
    expect(p.months).toBe(6);
    expect("allowances" in p && p.allowances).toEqual({ catalogueRecords: 300, activeProjects: 50, contractsPerMonth: 10, invoicesPerMonth: 75, financeTransactionsPerMonth: 500 });
  });
  it("standard trial stays Starter for 30 days", () => {
    const p = packageFor("standard_30_days");
    expect(p.packageKey).toBe("starter");
    expect(p.days).toBe(30);
  });
});
