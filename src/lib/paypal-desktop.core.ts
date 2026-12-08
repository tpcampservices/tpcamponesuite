// Client-safe rules for PayPal sandbox USD desktop licence test purchases.
// Nothing here grants access: verified payments stay pending licence fulfilment.

export type DesktopPeriod = "monthly" | "yearly";
/** Starter desktop licence, one-time USD, fixed term, manual renewal. */
export const PAYPAL_DESKTOP_PRICES: Record<DesktopPeriod, { cents: number; total: number }> = {
  monthly: { cents: 5000, total: 50 },
  yearly: { cents: 50000, total: 500 },
};

export function parseDesktopPeriod(v: unknown): DesktopPeriod {
  if (v === "monthly" || v === "yearly") return v;
  throw new Error("Choose a monthly or annual licence.");
}

export type StoredDesktopOrder = {
  id: string;
  purchase_kind: string;
  payment_provider: string | null;
  paypal_environment: string | null;
  paypal_order_id: string | null;
  merchant_reference: string | null;
  payment_currency: string | null;
  payment_amount_cents: number | null;
};

export type VerifiedCapture = {
  paypalOrderId: string;
  captureId: string;
  amountCents: number;
  currency: "USD";
  captureStatus: "COMPLETED";
  completedAt: string;
};

export type VerifyResult = { ok: true; capture: VerifiedCapture } | { ok: false; reason: string };

/**
 * Checks a PayPal order read back from the PayPal API with our own sandbox
 * credentials (so it belongs to our merchant) against the stored order.
 * The browser never supplies any of these values.
 */
export function verifyPaypalOrderForDesktop(order: StoredDesktopOrder, live: any, environment: string): VerifyResult {
  if (environment !== "sandbox") return { ok: false, reason: "not_sandbox" };
  if (order.purchase_kind !== "desktop_test" || order.payment_provider !== "paypal" || order.paypal_environment !== "sandbox")
    return { ok: false, reason: "wrong_purchase_purpose" };
  if (!live || typeof live !== "object") return { ok: false, reason: "no_provider_record" };
  if (!order.paypal_order_id || live.id !== order.paypal_order_id) return { ok: false, reason: "order_reference_mismatch" };
  if (live.intent !== "CAPTURE") return { ok: false, reason: "wrong_intent" };
  if (live.status !== "COMPLETED") return { ok: false, reason: `order_status_${String(live.status ?? "unknown")}` };
  const units = Array.isArray(live.purchase_units) ? live.purchase_units : [];
  if (units.length !== 1) return { ok: false, reason: "unexpected_purchase_units" };
  const unit = units[0];
  if (!order.merchant_reference || unit?.custom_id !== order.merchant_reference) return { ok: false, reason: "merchant_reference_mismatch" };
  const captures = Array.isArray(unit?.payments?.captures) ? unit.payments.captures : [];
  if (captures.length !== 1) return { ok: false, reason: "unexpected_capture_count" };
  const c = captures[0];
  if (c?.status !== "COMPLETED") return { ok: false, reason: `capture_status_${String(c?.status ?? "unknown")}` };
  if (typeof c?.id !== "string" || !c.id.trim()) return { ok: false, reason: "missing_capture_id" };
  const currency = c?.amount?.currency_code;
  const value = String(c?.amount?.value ?? "");
  if (currency !== "USD" || order.payment_currency !== "USD") return { ok: false, reason: "currency_mismatch" };
  if (!/^\d+\.\d{2}$/.test(value)) return { ok: false, reason: "amount_format" };
  const cents = Math.round(Number(value) * 100);
  if (cents !== order.payment_amount_cents) return { ok: false, reason: "amount_mismatch" };
  const completedAt = c.create_time ?? c.update_time;
  if (!completedAt || Number.isNaN(Date.parse(completedAt))) return { ok: false, reason: "invalid_completed_at" };
  return {
    ok: true,
    capture: { paypalOrderId: live.id, captureId: c.id, amountCents: cents, currency: "USD", captureStatus: "COMPLETED", completedAt },
  };
}

/** Webhook event → controlled status for a desktop order. Never "activate". */
export function desktopWebhookAction(eventType: string): "verify_and_record" | "failed" | "refunded" | "cancelled" | "log_only" {
  switch (eventType) {
    case "PAYMENT.CAPTURE.COMPLETED": return "verify_and_record";
    case "PAYMENT.CAPTURE.DENIED": return "failed";
    case "PAYMENT.CAPTURE.REFUNDED": return "refunded";
    case "CHECKOUT.ORDER.VOIDED": return "cancelled";
    default: return "log_only";
  }
}
