// Server-only: PayPal sandbox desktop licence test purchases. Never calls applyPaidOrder.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requestPaypalToken } from "./subscription.server";
import { PAYPAL_DESKTOP_RECONCILIATION_READY, verifyDesktopCaptureFailure, verifyPaypalOrderForDesktop, type StoredDesktopOrder } from "./paypal-desktop.core";

// Management-approved sandbox merchant, never supplied by a browser/event.
const SANDBOX_MERCHANT_ID = "48DA77MMJZAWJ";

const ORDER_COLS = "id, user_id, purchase_kind, payment_provider, paypal_environment, paypal_order_id, merchant_reference, payment_currency, payment_amount_cents, payment_status, fulfilment_status, billing_period, total_amount";

export async function sandboxToken() {
  const t = await requestPaypalToken("sandbox");
  if (!t.ok) throw new Error(`PayPal sandbox sign-in failed (${t.status ?? t.error})`);
  return t;
}

export async function readLivePaypalOrder(paypalOrderId: string) {
  const t = await sandboxToken();
  const res = await fetch(`${t.apiBase}/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`, {
    headers: { Authorization: `Bearer ${t.token}` },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) return { ok: false as const, status: res.status, debugId: res.headers.get("paypal-debug-id") };
  return { ok: true as const, body };
}

export async function loadDesktopOrderByPaypalId(paypalOrderId: string) {
  const { data } = await supabaseAdmin.from("plan_orders").select(ORDER_COLS)
    .eq("paypal_order_id", paypalOrderId).maybeSingle();
  return data as (StoredDesktopOrder & { user_id: string; payment_status: string; fulfilment_status: string | null }) | null;
}

/** Independent verification with PayPal, then the service-only atomic recording RPC. */
export async function verifyAndRecordDesktopCapture(order: StoredDesktopOrder) {
  // A pre-read plus the old recording RPC is NOT an atomic adverse-event guard.
  // Do not record any new paid order until the migration is separately approved.
  if (!PAYPAL_DESKTOP_RECONCILIATION_READY) return { outcome: "reconciliation_hold" as const, reason: "Atomic refund/reversal/dispute safeguards await management approval" };
  const live = await readLivePaypalOrder(order.paypal_order_id!);
  if (!live.ok) return { outcome: "provider_read_failed" as const, reason: `HTTP ${live.status}` };
  const v = verifyPaypalOrderForDesktop(order, live.body, "sandbox", SANDBOX_MERCHANT_ID);
  if (!v.ok) return { outcome: "not_verified" as const, reason: v.reason };
  const { data, error } = await supabaseAdmin.rpc("record_paypal_desktop_purchase_atomic", {
    _order_id: order.id, _paypal_order_id: v.capture.paypalOrderId, _capture_id: v.capture.captureId,
    _amount_cents: v.capture.amountCents, _currency: v.capture.currency,
    _capture_status: v.capture.captureStatus, _completed_at: v.capture.completedAt,
  });
  if (error) return { outcome: "recording_rejected" as const, reason: error.message };
  return { outcome: data as "recorded" | "duplicate" | "conflict_review", captureId: v.capture.captureId };
}

export async function verifyAndMarkDesktopFailure(order: StoredDesktopOrder, eventType: string, captureId: string | null) {
  if (!order.paypal_order_id) return { outcome: "not_verified", reason: "missing_order_reference" };
  const live = await readLivePaypalOrder(order.paypal_order_id);
  if (!live.ok) return { outcome: "not_verified", reason: `HTTP ${live.status}` };
  if (!captureId || live.body?.purchase_units?.[0]?.payments?.captures?.[0]?.id !== captureId || !verifyDesktopCaptureFailure(order, live.body, SANDBOX_MERCHANT_ID)) return { outcome: "not_verified", reason: "Capture failure or merchant association not independently verified" };
  return markDesktopOrder(order.id, "failed", `PayPal ${eventType}; independently verified failed capture`);
}

export async function markDesktopOrder(orderId: string, status: "failed" | "cancelled" | "refunded", reason: string) {
  const { data, error } = await supabaseAdmin.rpc("mark_paypal_desktop_order_atomic", {
    _order_id: orderId, _new_status: status, _reason: reason,
  });
  if (error) return { outcome: "rejected" as const, reason: error.message };
  return { outcome: data as "updated" | "duplicate" };
}
