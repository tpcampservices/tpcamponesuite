// Server-side guard for which packages may be bought through self-service checkout.
// Starter is public; other packages only for an existing customer renewing the same
// package (a previously paid order on it) or a Super Admin arranging a consultative sale.
import type { PlanId } from "./plans";
import { CHECKOUT_CONSULTATION_ONLY, PUBLIC_CHECKOUT_PLAN_IDS, isCheckoutAllowed } from "./campaign.core";

export async function assertPlanCheckoutAllowed(context: { supabase: any; userId: string }, planId: PlanId) {
  if (PUBLIC_CHECKOUT_PLAN_IDS.includes(planId)) return;
  const { data: admin, error: roleErr } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count, error } = await supabaseAdmin
    .from("plan_orders").select("id", { count: "exact", head: true })
    .eq("user_id", context.userId).eq("plan_id", planId).eq("payment_status", "paid");
  if (roleErr && error) throw new Error(CHECKOUT_CONSULTATION_ONLY);
  if (!isCheckoutAllowed(planId, { isSuperAdmin: !roleErr && admin === true, hasPaidOrderForPlan: !error && (count ?? 0) > 0 })) {
    throw new Error(CHECKOUT_CONSULTATION_ONLY);
  }
}
