// Client-safe rules for PayPal sandbox USD desktop licence test purchases.
// Nothing here grants access: verified payments stay pending licence fulfilment.

export type DesktopPeriod = "monthly" | "yearly";
// Fail closed until an authorised migration supplies atomic adverse-event holds.
// Existing RPCs cannot persist partial refunds/reversals/disputes safely.
export const PAYPAL_DESKTOP_RECONCILIATION_READY = false;
export const PAYPAL_DESKTOP_REVIEW_MESSAGE = "Sandbox capture is paused pending approval of refund, reversal and dispute safeguards.";

export function assertDesktopCaptureEligible(status: string) {
  if (status !== "created" && status !== "approved") throw new Error("This order cannot be captured. Start a new sandbox test only after approval.");
  if (!PAYPAL_DESKTOP_RECONCILIATION_READY) throw new Error(PAYPAL_DESKTOP_REVIEW_MESSAGE);
}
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
export function verifyPaypalOrderForDesktop(order: StoredDesktopOrder, live: any, environment: string, expectedMerchantId: string): VerifyResult {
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
  if (!expectedMerchantId || unit?.payee?.merchant_id !== expectedMerchantId) return { ok: false, reason: "merchant_mismatch" };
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

/** Shared outer routing and inner classification. Notifications are not financial proof. */
export function desktopWebhookAction(eventType: string): "verify_and_record" | "verify_failure" | "refund_review" | "reversal_review" | "refund_pending" | "refund_failed" | "dispute_review" | "pending" | "approved" | "approval_reversed" | "log_only" {
  switch (eventType) {
    case "PAYMENT.CAPTURE.COMPLETED": return "verify_and_record";
    case "PAYMENT.CAPTURE.DENIED":
    case "PAYMENT.CAPTURE.DECLINED": return "verify_failure";
    case "PAYMENT.CAPTURE.REFUNDED": return "refund_review";
    case "PAYMENT.CAPTURE.REVERSED": return "reversal_review";
    case "PAYMENT.REFUND.PENDING": return "refund_pending";
    case "PAYMENT.REFUND.FAILED": return "refund_failed";
    case "CUSTOMER.DISPUTE.CREATED":
    case "CUSTOMER.DISPUTE.UPDATED":
    case "CUSTOMER.DISPUTE.RESOLVED": return "dispute_review";
    case "PAYMENT.CAPTURE.PENDING": return "pending";
    case "CHECKOUT.ORDER.APPROVED": return "approved";
    case "CHECKOUT.PAYMENT-APPROVAL.REVERSED": return "approval_reversed";
    default: return "log_only";
  }
}

export function isDesktopPaypalWebhook(eventType: string) {
  return desktopWebhookAction(eventType) !== "log_only";
}

/** Association hints only: financial proof still comes from PayPal reads. */
export function desktopWebhookReferences(type: string, resource: any): { orderId: string | null; captureId: string | null } {
  const valid = (v: unknown) => typeof v === "string" && /^[A-Z0-9]{10,40}$/.test(v) ? v : null;
  const orderId = valid(resource?.supplementary_data?.related_ids?.order_id)
    ?? (["CHECKOUT.ORDER.APPROVED", "CHECKOUT.PAYMENT-APPROVAL.REVERSED"].includes(type) ? valid(resource?.id) : null);
  const captureLink = Array.isArray(resource?.links) ? resource.links.find((l: any) => l?.rel === "up" && typeof l?.href === "string" && /^https:\/\/api(?:-m)?\.sandbox\.paypal\.com\/v2\/payments\/captures\/[A-Z0-9]{10,40}$/.test(l.href)) : null;
  const captureId = valid(resource?.supplementary_data?.related_ids?.capture_id)
    ?? (type.startsWith("PAYMENT.CAPTURE.") && type !== "PAYMENT.CAPTURE.REFUNDED" ? valid(resource?.id) : null)
    ?? valid(captureLink?.href?.split("/").pop())
    ?? (type.startsWith("CUSTOMER.DISPUTE.") && resource?.disputed_transactions?.length === 1 ? valid(resource.disputed_transactions[0]?.seller_transaction_id) : null);
  return { orderId, captureId };
}

/** A signed notification still requires an independent order read before failure. */
export function verifyDesktopCaptureFailure(order: StoredDesktopOrder, live: any, expectedMerchantId: string) {
  if (order.purchase_kind !== "desktop_test" || order.payment_provider !== "paypal" || order.paypal_environment !== "sandbox") return false;
  if (!order.paypal_order_id || live?.id !== order.paypal_order_id || live?.intent !== "CAPTURE") return false;
  const units = live?.purchase_units;
  if (!Array.isArray(units) || units.length !== 1) return false;
  const u = units[0];
  if (!expectedMerchantId || u?.payee?.merchant_id !== expectedMerchantId || !order.merchant_reference || u?.custom_id !== order.merchant_reference) return false;
  const captures = u?.payments?.captures;
  if (!Array.isArray(captures) || captures.length !== 1) return false;
  const c = captures[0];
  const value = String(c?.amount?.value ?? "");
  return typeof c?.id === "string" && c.id.length > 0 && ["DECLINED", "DENIED", "FAILED"].includes(c?.status)
    && order.payment_currency === "USD" && c?.amount?.currency_code === "USD"
    && /^\d+\.\d{2}$/.test(value) && Math.round(Number(value) * 100) === order.payment_amount_cents;
}
