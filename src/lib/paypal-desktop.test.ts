import { describe, expect, it } from "vitest";
import { assertDesktopCaptureEligible, PAYPAL_DESKTOP_PRICES, desktopWebhookAction, desktopWebhookReferences, isDesktopPaypalWebhook, parseDesktopPeriod, verifyDesktopCaptureFailure, verifyPaypalOrderForDesktop } from "./paypal-desktop.core";

const order = {
  id: "o1", purchase_kind: "desktop_test", payment_provider: "paypal", paypal_environment: "sandbox",
  paypal_order_id: "5O190127TN364715T", merchant_reference: "desktop-test-v1:paypal:abc",
  payment_currency: "USD", payment_amount_cents: 5000,
};
const live = (over: any = {}, cap: any = {}) => ({
  id: "5O190127TN364715T", intent: "CAPTURE", status: "COMPLETED",
  purchase_units: [{ payee: { merchant_id: "48DA77MMJZAWJ" }, custom_id: "desktop-test-v1:paypal:abc", payments: { captures: [{
    id: "3C679366HH908993F", status: "COMPLETED", amount: { currency_code: "USD", value: "50.00" },
    create_time: "2026-12-08T19:00:00Z", ...cap }] } }],
  ...over,
});

describe("PayPal desktop prices", () => {
  it("Starter monthly is USD 50.00 and annual USD 500.00", () => {
    expect(PAYPAL_DESKTOP_PRICES.monthly.cents).toBe(5000);
    expect(PAYPAL_DESKTOP_PRICES.yearly.cents).toBe(50000);
  });
  it("only monthly or annual are accepted", () => {
    expect(() => parseDesktopPeriod("weekly")).toThrow();
    expect(parseDesktopPeriod("yearly")).toBe("yearly");
  });
});

describe("independent capture verification", () => {
  it("accepts an exact completed sandbox capture", () => {
    const r = verifyPaypalOrderForDesktop(order, live(), "sandbox", "48DA77MMJZAWJ");
    expect(r.ok && r.capture.captureId).toBe("3C679366HH908993F");
  });
  it.each([
    ["live environment", order, live(), "live", "not_sandbox"],
    ["legacy order", { ...order, purchase_kind: "legacy_cloud" }, live(), "sandbox", "wrong_purchase_purpose"],
    ["other order id", order, live({ id: "OTHER123456" }), "sandbox", "order_reference_mismatch"],
    ["not completed", order, live({ status: "APPROVED" }), "sandbox", "order_status_APPROVED"],
    ["foreign reference", order, live({ purchase_units: [{ ...live().purchase_units[0], custom_id: "x" }] }), "sandbox", "merchant_reference_mismatch"],
    ["foreign merchant", order, live({ purchase_units: [{ ...live().purchase_units[0], payee: { merchant_id: "OTHER" } }] }), "sandbox", "merchant_mismatch"],
    ["pending capture", order, live({}, { status: "PENDING" }), "sandbox", "capture_status_PENDING"],
    ["empty capture id", order, live({}, { id: " " }), "sandbox", "missing_capture_id"],
    ["wrong currency", order, live({}, { amount: { currency_code: "TTD", value: "50.00" } }), "sandbox", "currency_mismatch"],
    ["wrong amount", order, live({}, { amount: { currency_code: "USD", value: "5.00" } }), "sandbox", "amount_mismatch"],
    ["bad timestamp", order, live({}, { create_time: "nope", update_time: undefined }), "sandbox", "invalid_completed_at"],
  ])("rejects %s", (_n, o, l, env, reason) => {
    const r = verifyPaypalOrderForDesktop(o as any, l, env as string, "48DA77MMJZAWJ");
    expect(r).toEqual({ ok: false, reason });
  });
});

describe("webhook events never activate", () => {
  it("maps events to controlled outcomes", () => {
    expect(desktopWebhookAction("PAYMENT.CAPTURE.COMPLETED")).toBe("verify_and_record");
    expect(desktopWebhookAction("PAYMENT.CAPTURE.DENIED")).toBe("verify_failure");
    expect(desktopWebhookAction("PAYMENT.CAPTURE.REFUNDED")).toBe("refund_review");
    expect(desktopWebhookAction("BILLING.SUBSCRIPTION.ACTIVATED")).toBe("log_only");
  });
});

describe("W6.2F interim reconciliation safety", () => {
  it.each([
    ["PAYMENT.CAPTURE.DECLINED", "verify_failure"],
    ["PAYMENT.CAPTURE.DENIED", "verify_failure"],
    ["PAYMENT.CAPTURE.REVERSED", "reversal_review"],
    ["PAYMENT.CAPTURE.REFUNDED", "refund_review"],
    ["PAYMENT.CAPTURE.PENDING", "pending"],
    ["CHECKOUT.ORDER.APPROVED", "approved"],
    ["PAYMENT.REFUND.PENDING", "refund_pending"],
    ["PAYMENT.REFUND.FAILED", "refund_failed"],
    ["CUSTOMER.DISPUTE.CREATED", "dispute_review"],
    ["CUSTOMER.DISPUTE.UPDATED", "dispute_review"],
    ["CUSTOMER.DISPUTE.RESOLVED", "dispute_review"],
    ["CHECKOUT.PAYMENT-APPROVAL.REVERSED", "approval_reversed"],
  ])("outer routing agrees with inner handler for %s", (event, action) => {
    expect(isDesktopPaypalWebhook(event)).toBe(true);
    expect(desktopWebhookAction(event)).toBe(action);
  });
  it("does not implement an undocumented order-void event", () => {
    expect(isDesktopPaypalWebhook("CHECKOUT.ORDER.VOIDED")).toBe(false);
    expect(isDesktopPaypalWebhook("PAYMENT.AUTHORIZATION.VOIDED")).toBe(false);
  });
  it.each(["created", "approved", "failed", "refunded", "review", "cancelled", "paid"])("blocks new capture/fulfilment for %s while the schema is unsafe", (status) => {
    expect(() => assertDesktopCaptureEligible(status)).toThrow();
  });
  it.each(["DECLINED", "DENIED", "FAILED"])("verifies %s against an independent provider order", (status) => {
    expect(verifyDesktopCaptureFailure(order, live({ status: "APPROVED" }, { status }), "48DA77MMJZAWJ")).toBe(true);
  });
  it.each(["PENDING", "COMPLETED", "REFUNDED", "PARTIALLY_REFUNDED"])("does not mark %s failed", (status) => {
    expect(verifyDesktopCaptureFailure(order, live({}, { status }), "48DA77MMJZAWJ")).toBe(false);
  });
  it("rejects a failure associated with the wrong merchant or amount", () => {
    expect(verifyDesktopCaptureFailure(order, live({}, { status: "DECLINED" }), "OTHER")).toBe(false);
    expect(verifyDesktopCaptureFailure(order, live({}, { status: "DECLINED", amount: { currency_code: "USD", value: "5.00" } }), "48DA77MMJZAWJ")).toBe(false);
  });
  it("associates a refund using its capture link, not its refund id", () => {
    expect(desktopWebhookReferences("PAYMENT.CAPTURE.REFUNDED", {
      id: "REFUND123456", links: [{ rel: "up", href: "https://api.sandbox.paypal.com/v2/payments/captures/0VF455097Y763715T" }],
    })).toEqual({ orderId: null, captureId: "0VF455097Y763715T" });
  });
  it("does not fetch or trust foreign/live capture links", () => {
    expect(desktopWebhookReferences("PAYMENT.CAPTURE.REFUNDED", {
      links: [{ rel: "up", href: "https://evil.invalid/v2/payments/captures/0VF455097Y763715T" }],
    }).captureId).toBeNull();
  });
  it("associates a single dispute by seller transaction, never title", () => {
    expect(desktopWebhookReferences("CUSTOMER.DISPUTE.CREATED", { disputed_transactions: [{ seller_transaction_id: "0VF455097Y763715T" }] }).captureId).toBe("0VF455097Y763715T");
    expect(desktopWebhookReferences("CUSTOMER.DISPUTE.CREATED", { disputed_transactions: [{ seller_transaction_id: "0VF455097Y763715T" }, { seller_transaction_id: "OTHERCAPTURE123" }] }).captureId).toBeNull();
  });
});
