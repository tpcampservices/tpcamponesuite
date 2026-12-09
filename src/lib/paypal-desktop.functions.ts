import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertDesktopCaptureEligible, parseDesktopPeriod, PAYPAL_DESKTOP_PRICES } from "./paypal-desktop.core";

async function assertSuperAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" });
  if (error || data !== true) throw new Error("PayPal sandbox testing is limited to Super Admins.");
}

export const paypalDesktopAvailable = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" });
    if (data !== true) return { available: false, clientId: null as string | null };
    const { getPaypalCredentials } = await import("./subscription.server");
    const c = await getPaypalCredentials("sandbox");
    // Client ID is public by design; the secret never leaves the server.
    return { available: Boolean(c.clientId && c.clientSecret), clientId: c.clientId ?? null };
  });

/** Creates a sandbox USD order for a Starter desktop licence. Amount is server-set. */
export const createPaypalDesktopOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { period?: unknown }) => ({ period: parseDesktopPeriod(d?.period) }))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { resolveCurrentWorkspace } = await import("./workspace.server");
    const { sandboxToken } = await import("./paypal-desktop.server");
    const ws = await resolveCurrentWorkspace(context.userId);
    if (!ws?.id) throw new Error("An active workspace is required.");
    const price = PAYPAL_DESKTOP_PRICES[data.period];
    const reference = `desktop-test-v1:paypal:${crypto.randomUUID()}`;
    const t = await sandboxToken();
    const res = await fetch(`${t.apiBase}/v2/checkout/orders`, {
      method: "POST",
      headers: { Authorization: `Bearer ${t.token}`, "Content-Type": "application/json", "PayPal-Request-Id": reference },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{
          custom_id: reference,
          description: `TP-CAMP OneSuite Starter desktop licence — ${data.period === "yearly" ? "12 months" : "1 month"}, manual renewal (sandbox test)`,
          amount: { currency_code: "USD", value: price.total.toFixed(2) },
        }],
        application_context: { brand_name: "TP-CAMP OneSuite", shipping_preference: "NO_SHIPPING", user_action: "PAY_NOW" },
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string };
    if (!res.ok || !body.id) {
      console.error("PayPal sandbox order create failed", res.status, res.headers.get("paypal-debug-id"));
      throw new Error("Could not start the PayPal sandbox payment.");
    }
    const { data: row, error } = await supabaseAdmin.from("plan_orders").insert({
      user_id: context.userId, organization_id: ws.id, plan_id: "starter", billing_period: data.period,
      currency: "USD", base_price: price.total, add_on_total: 0, onboarding_fee: 0, total_amount: price.total,
      addons: [] as never, paypal_order_id: body.id, payment_status: "created", payment_provider: "paypal",
      purchase_kind: "desktop_test", paypal_environment: "sandbox", fulfilment_status: "pending_fulfilment",
      payment_currency: "USD", payment_amount: price.total, payment_amount_cents: price.cents,
      merchant_reference: reference, provider_reference: body.id,
    }).select("id").single();
    if (error) throw new Error(error.message);
    return { paypalOrderId: body.id, orderRowId: row.id, amount: price.total, currency: "USD" as const };
  });

/** Server-side capture after buyer approval, then independent verification and recording. */
export const capturePaypalDesktopOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { paypalOrderId?: unknown }) => {
    const id = typeof d?.paypalOrderId === "string" ? d.paypalOrderId.trim() : "";
    if (!/^[A-Z0-9]{10,40}$/.test(id)) throw new Error("Invalid PayPal order reference.");
    return { paypalOrderId: id };
  })
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context);
    const { loadDesktopOrderByPaypalId, sandboxToken, verifyAndRecordDesktopCapture, markDesktopOrder } = await import("./paypal-desktop.server");
    const order = await loadDesktopOrderByPaypalId(data.paypalOrderId);
    if (!order || order.user_id !== context.userId || order.purchase_kind !== "desktop_test") throw new Error("Order not found.");
    if (order.payment_status === "paid") return { status: "paid", fulfilment: "pending_fulfilment", note: "Already recorded" };
    // Never retry declined orders or charge while reconciliation is incomplete.
    assertDesktopCaptureEligible(order.payment_status);
    const t = await sandboxToken();
    const res = await fetch(`${t.apiBase}/v2/checkout/orders/${encodeURIComponent(data.paypalOrderId)}/capture`, {
      method: "POST",
      headers: { Authorization: `Bearer ${t.token}`, "Content-Type": "application/json", "PayPal-Request-Id": `capture-${order.id}` },
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as any;
      const issue = String(body?.details?.[0]?.issue ?? "");
      if (issue !== "ORDER_ALREADY_CAPTURED") {
        if (issue === "INSTRUMENT_DECLINED") return { status: "declined", fulfilment: null, note: "Payment method declined — choose another." };
        await markDesktopOrder(order.id, "failed", `PayPal capture ${res.status} ${issue}`);
        return { status: "failed", fulfilment: null, note: `PayPal refused the capture (${issue || res.status}).` };
      }
    }
    const r = await verifyAndRecordDesktopCapture(order);
    if (r.outcome === "recorded" || r.outcome === "duplicate")
      return { status: "paid", fulfilment: "pending_fulfilment", note: "Payment confirmed. Desktop licence fulfilment is pending." };
    return { status: "review", fulfilment: null, note: `Payment could not be verified (${"reason" in r ? r.reason : r.outcome}).` };
  });

export const cancelPaypalDesktopOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { paypalOrderId?: unknown }) => ({ paypalOrderId: String(d?.paypalOrderId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context);
    const { loadDesktopOrderByPaypalId, markDesktopOrder } = await import("./paypal-desktop.server");
    const order = await loadDesktopOrderByPaypalId(data.paypalOrderId);
    if (!order || order.user_id !== context.userId) throw new Error("Order not found.");
    return markDesktopOrder(order.id, "cancelled", "Buyer cancelled at PayPal");
  });
