// Strict read-only entitlement v2. Legacy refresh and all default resolvers stay unchanged.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { EntitlementRow } from "./access.server";
import { deriveAccess, isEntitlementStatus } from "./entitlement-model";
import { getPlan, LIMIT_LABELS, type PlanLimits } from "./plans";

export class ScopedEntitlementError extends Error {
  constructor(public code: string, public httpStatus = 403) { super(code); }
}

function validDate(value: unknown): boolean {
  return value === null || (typeof value === "string" && Number.isFinite(Date.parse(value)));
}

/** Uses the same owner/link and deriveAccess rules without calling the writing refresh helper. */
export async function readOnlyWorkspaceEntitlement(workspaceId: string): Promise<EntitlementRow | null> {
  const { data: workspace, error: workspaceError } = await supabaseAdmin
    .from("workspaces").select("id, owner_user_id").eq("id", workspaceId).maybeSingle();
  if (workspaceError) throw new ScopedEntitlementError("service_unavailable", 503);
  if (!workspace || workspace.id !== workspaceId || !workspace.owner_user_id)
    throw new ScopedEntitlementError("workspace_unavailable");
  const { data: row, error } = await supabaseAdmin.from("access_entitlements")
    .select("user_id, workspace_id, plan_id, status, access_status, billing_period, access_start_date, access_expiry_date, seats_extra, seats_limit, allowed_apps")
    .eq("user_id", workspace.owner_user_id).maybeSingle();
  if (error) throw new ScopedEntitlementError("service_unavailable", 503);
  if (!row) return null;
  if (row.user_id !== workspace.owner_user_id || row.workspace_id !== workspaceId)
    throw new ScopedEntitlementError("workspace_entitlement_mismatch");
  if (!isEntitlementStatus(row.status) || (row.plan_id !== null && !getPlan(row.plan_id)) ||
      !validDate(row.access_start_date) || !validDate(row.access_expiry_date) ||
      (row.access_start_date && row.access_expiry_date && Date.parse(row.access_start_date) > Date.parse(row.access_expiry_date)) ||
      !Number.isSafeInteger(row.seats_extra) || row.seats_extra < 0 ||
      (row.seats_limit !== null && (!Number.isSafeInteger(row.seats_limit) || row.seats_limit < 0)) ||
      (row.billing_period !== null && row.billing_period !== "monthly" && row.billing_period !== "yearly" && row.billing_period !== "none") ||
      (row.allowed_apps !== null && (!Array.isArray(row.allowed_apps) || !row.allowed_apps.every((a) => typeof a === "string"))))
    throw new ScopedEntitlementError("invalid_subscription", 503);
  const derived = deriveAccess({ planId: row.plan_id, status: row.status, expiryDate: row.access_expiry_date });
  return { ...row, status: derived.status, access_status: derived.accessStatus } as EntitlementRow;
}

export async function workspaceEntitlementFor(userId: string, workspaceId: string, appSlug: string) {
  const { resolveWorkspaceAppAuthorization } = await import("./workspace.server");
  // Strict mode propagates checked query errors and read-only entitlement reads throughout the existing resolver.
  const authz = await resolveWorkspaceAppAuthorization(userId, workspaceId, appSlug, true);
  if (authz.userId !== userId || authz.workspaceId !== workspaceId || authz.appSlug !== appSlug)
    throw new ScopedEntitlementError("workspace_mismatch");
  if (authz.workspaceStatus !== "active" || authz.membershipStatus !== "active" || !authz.membershipId)
    throw new ScopedEntitlementError(authz.reason ?? "membership_inactive");
  if (!authz.authorized || authz.accessLevel === "no_access")
    throw new ScopedEntitlementError(authz.reason ?? "app_access_denied");
  const { data: gate, error } = await supabaseAdmin.from("workspaces")
    .select("id, sso_eligible").eq("id", workspaceId).maybeSingle();
  if (error) throw new ScopedEntitlementError("service_unavailable", 503);
  if (gate?.id !== workspaceId || gate.sso_eligible !== true)
    throw new ScopedEntitlementError("workspace_not_enabled");
  const row = await readOnlyWorkspaceEntitlement(workspaceId);
  // Super Admin authorization is not a substitute for a customer's subscription.
  if (!row || row.access_status !== "active") throw new ScopedEntitlementError("no_entitlement");
  const plan = getPlan(row.plan_id);
  if (!plan) throw new ScopedEntitlementError("invalid_subscription", 503);
  return {
    entitlement_version: 2,
    user_id: userId,
    workspace_id: workspaceId,
    app_slug: appSlug,
    authorized: true,
    app_access: authz.accessLevel,
    hasAccess: true,
    status: row.access_status,
    subscriptionStatus: row.status,
    planId: plan.id,
    planName: plan.name,
    billingPeriod: row.billing_period,
    startDate: row.access_start_date,
    expiryDate: row.access_expiry_date,
    seats: (row.seats_limit ?? plan.limits.seats) + row.seats_extra,
    limits: (Object.keys(LIMIT_LABELS) as (keyof PlanLimits)[]).map((metric) => ({
      metric, label: LIMIT_LABELS[metric],
      limit: metric === "seats" ? (row.seats_limit ?? plan.limits.seats) + row.seats_extra : plan.limits[metric],
    })),
  };
}