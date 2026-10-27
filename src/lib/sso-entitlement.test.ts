import { beforeEach, describe, expect, it, vi } from "vitest";

const USER = "11111111-1111-4111-8111-111111111111";
const OWNER = "22222222-2222-4222-8222-222222222222";
const A = "aaaaaaaa-1111-4111-8111-111111111111";
const B = "bbbbbbbb-2222-4222-8222-222222222222";
const state = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown> | null>,
  errors: new Set<string>(), superAdmin: false, writes: 0, refresh: vi.fn(),
}));

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: (table: string) => {
  const filters: Record<string, unknown> = {};
  const result = () => {
    let data = state.rows[table] ?? null;
    if (table === "user_roles") data = state.superAdmin ? { role: "super_admin" } : null;
    if (table === "workspaces" && filters.id === B) data = { id: B, owner_user_id: OWNER, sso_eligible: true };
    return { data, error: state.errors.has(table) ? { message: "private detail" } : null };
  };
  const q = {
    select: () => q, eq: (k: string, v: unknown) => { filters[k] = v; return q; },
    maybeSingle: async () => result(),
    then: (resolve: (r: unknown) => unknown) => {
      const r = result(); return Promise.resolve({ ...r, data: r.data ? [r.data] : [] }).then(resolve);
    },
    update: () => { state.writes++; throw new Error("Unexpected write"); },
    insert: () => { state.writes++; throw new Error("Unexpected write"); },
  };
  return q;
} } }));
vi.mock("./access.server", () => ({ refreshEntitlementStatus: state.refresh }));

const { workspaceEntitlementFor, readOnlyWorkspaceEntitlement } = await import("./sso-entitlement.server");

beforeEach(() => {
  state.errors.clear(); state.superAdmin = false; state.writes = 0; state.refresh.mockClear();
  state.rows = {
    workspaces: { id: A, owner_user_id: OWNER, sso_eligible: true },
    workspace_memberships: {
      id: "m1", user_id: USER, workspace_id: A, status: "active", role_id: "r1", joined_at: null,
      workspace_roles: { role_key: "staff", name: "Staff", is_system: true },
      workspaces: { id: A, name: "A", slug: "a", owner_user_id: OWNER, status: "active", sso_eligible: true },
    },
    workspace_member_app_access: { app_key: "catalog", access_level: "edit" },
    workspace_role_permissions: { workspace_permissions: { permission_key: "catalog.access" } },
    workspace_member_permission_overrides: null,
    access_entitlements: {
      user_id: OWNER, workspace_id: A, plan_id: "growth", status: "active", access_status: "active",
      billing_period: "monthly", access_start_date: "2026-01-01", access_expiry_date: "2099-01-01",
      seats_extra: 2, seats_limit: null, allowed_apps: ["catalog"],
    },
  };
});

function row(table: string) { const r = state.rows[table]; if (!r) throw new Error("Missing fixture"); return r; }
describe("D1A strict scoped resolver using real workspace authorization", () => {
  it("returns the requested workspace plan and seats without refreshing or writing", async () => {
    const r = await workspaceEntitlementFor(USER, A, "catalog");
    expect(r).toMatchObject({ entitlement_version: 2, workspace_id: A, planId: "growth", seats: 5, app_access: "edit", hasAccess: true });
    expect(r.limits.find((l) => l.metric === "catalogRecords")?.limit).toBe(300);
    expect(state.refresh).not.toHaveBeenCalled(); expect(state.writes).toBe(0);
  });
  it("never falls back from B to A's subscription", async () => {
    row("workspace_memberships").workspace_id = B;
    row("workspace_memberships").workspaces = { id: B, status: "active", sso_eligible: true };
    await expect(workspaceEntitlementFor(USER, B, "catalog")).rejects.toThrow("workspace_entitlement_mismatch");
    expect(state.refresh).not.toHaveBeenCalled();
  });
  it("uses B's own pro limits when B has the linked subscription", async () => {
    row("workspace_memberships").workspace_id = B;
    row("workspace_memberships").workspaces = { id: B, status: "active", sso_eligible: true };
    Object.assign(row("access_entitlements"), { workspace_id: B, plan_id: "pro" });
    const r = await workspaceEntitlementFor(USER, B, "catalog");
    expect(r.planId).toBe("pro"); expect(r.seats).toBe(10);
    expect(r.limits.find((l) => l.metric === "catalogRecords")?.limit).toBe(1000);
  });
  it("rejects nonmembers", async () => {
    state.rows.workspace_memberships = null;
    await expect(workspaceEntitlementFor(USER, A, "catalog")).rejects.toThrow("no_membership");
  });
  it("rejects inactive workspace", async () => {
    row("workspace_memberships").workspaces = { id: A, status: "suspended" };
    await expect(workspaceEntitlementFor(USER, A, "catalog")).rejects.toThrow("workspace_inactive");
  });
  it.each(["suspended", "removed"])("rejects %s membership", async (status) => {
    row("workspace_memberships").status = status;
    await expect(workspaceEntitlementFor(USER, A, "catalog")).rejects.toThrow("membership_");
  });
  it("rejects invalid app", async () => {
    await expect(workspaceEntitlementFor(USER, A, "bogus")).rejects.toThrow("workspace_mismatch");
  });
  it("rejects excluded app", async () => {
    row("access_entitlements").allowed_apps = ["splits"];
    await expect(workspaceEntitlementFor(USER, A, "catalog")).rejects.toThrow("app_not_in_plan");
  });
  it("rejects member with no app access", async () => {
    row("workspace_member_app_access").access_level = "no_access";
    await expect(workspaceEntitlementFor(USER, A, "catalog")).rejects.toThrow("no_access");
  });
  it("rejects rollout disabled workspace", async () => {
    row("workspaces").sso_eligible = false;
    await expect(workspaceEntitlementFor(USER, A, "catalog")).rejects.toThrow("workspace_not_enabled");
  });
  it.each([null, B])("rejects a mismatched subscription link %s", async (link) => {
    row("access_entitlements").workspace_id = link;
    await expect(readOnlyWorkspaceEntitlement(A)).rejects.toThrow("workspace_entitlement_mismatch");
  });
  it("rejects wrong subscription owner", async () => {
    row("access_entitlements").user_id = USER;
    await expect(readOnlyWorkspaceEntitlement(A)).rejects.toThrow("workspace_entitlement_mismatch");
  });
  it("rejects missing entitlement", async () => {
    state.rows.access_entitlements = null;
    await expect(workspaceEntitlementFor(USER, A, "catalog")).rejects.toThrow("no_entitlement");
  });
  it("expiry denies immediately with no new grace or mutation", async () => {
    row("access_entitlements").access_expiry_date = "2026-01-02";
    await expect(workspaceEntitlementFor(USER, A, "catalog")).rejects.toThrow("no_entitlement");
    expect(state.writes).toBe(0); expect(state.refresh).not.toHaveBeenCalled();
  });
  it("Super Admin authorization does not substitute for a customer subscription", async () => {
    state.superAdmin = true; state.rows.access_entitlements = null;
    await expect(workspaceEntitlementFor(USER, A, "catalog")).rejects.toThrow("no_entitlement");
  });
  it.each(["user_roles", "workspaces", "workspace_memberships", "workspace_member_app_access", "workspace_role_permissions", "workspace_member_permission_overrides", "access_entitlements"])("fails closed on %s query error", async (table) => {
    state.errors.add(table);
    await expect(workspaceEntitlementFor(USER, A, "catalog")).rejects.toThrow();
    expect(state.refresh).not.toHaveBeenCalled(); expect(state.writes).toBe(0);
  });
  it.each([
    ["access_expiry_date", "bad-date"], ["access_start_date", "bad-date"],
    ["status", "bogus"], ["plan_id", "bogus"], ["seats_extra", -1],
    ["seats_limit", -1], ["billing_period", "bogus"], ["allowed_apps", {}],
  ])("fails closed on malformed %s", async (key, value) => {
    row("access_entitlements")[String(key)] = value;
    await expect(readOnlyWorkspaceEntitlement(A)).rejects.toThrow("invalid_subscription");
  });
  it("preserves open-ended trial semantics", async () => {
    Object.assign(row("access_entitlements"), { status: "trial", access_expiry_date: null });
    expect((await workspaceEntitlementFor(USER, A, "catalog")).subscriptionStatus).toBe("trial");
  });
  it("preserves existing no-expiry manual subscription periods", async () => {
    Object.assign(row("access_entitlements"), { billing_period: "none", access_expiry_date: null });
    const result = await workspaceEntitlementFor(USER, A, "catalog");
    expect(result.billingPeriod).toBe("none"); expect(result.hasAccess).toBe(true);
    expect(state.refresh).not.toHaveBeenCalled(); expect(state.writes).toBe(0);
  });
});