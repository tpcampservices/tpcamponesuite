import { describe, expect, it } from "vitest";
import { PAYPAL_DESKTOP_PRICES, desktopWebhookAction, parseDesktopPeriod, verifyPaypalOrderForDesktop } from "./paypal-desktop.core";

const order = {
  id: "o1", purchase_kind: "desktop_test", payment_provider: "paypal", paypal_environment: "sandbox",
  paypal_order_id: "5O190127TN364715T", merchant_reference: "desktop-test-v1:paypal:abc",
  payment_currency: "USD", payment_amount_cents: 5000,
};
const live = (over: any = {}, cap: any = {}) => ({
  id: "5O190127TN364715T", intent: "CAPTURE", status: "COMPLETED",
  purchase_units: [{ custom_id: "desktop-test-v1:paypal:abc", payments: { captures: [{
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
    const r = verifyPaypalOrderForDesktop(order, live(), "sandbox");
    expect(r.ok && r.capture.captureId).toBe("3C679366HH908993F");
  });
  it.each([
    ["live environment", order, live(), "live", "not_sandbox"],
    ["legacy order", { ...order, purchase_kind: "legacy_cloud" }, live(), "sandbox", "wrong_purchase_purpose"],
    ["other order id", order, live({ id: "OTHER123456" }), "sandbox", "order_reference_mismatch"],
    ["not completed", order, live({ status: "APPROVED" }), "sandbox", "order_status_APPROVED"],
    ["foreign reference", order, live({ purchase_units: [{ custom_id: "x", payments: live().purchase_units[0].payments }] }), "sandbox", "merchant_reference_mismatch"],
    ["pending capture", order, live({}, { status: "PENDING" }), "sandbox", "capture_status_PENDING"],
    ["empty capture id", order, live({}, { id: " " }), "sandbox", "missing_capture_id"],
    ["wrong currency", order, live({}, { amount: { currency_code: "TTD", value: "50.00" } }), "sandbox", "currency_mismatch"],
    ["wrong amount", order, live({}, { amount: { currency_code: "USD", value: "5.00" } }), "sandbox", "amount_mismatch"],
    ["bad timestamp", order, live({}, { create_time: "nope", update_time: undefined }), "sandbox", "invalid_completed_at"],
  ])("rejects %s", (_n, o, l, env, reason) => {
    const r = verifyPaypalOrderForDesktop(o as any, l, env as string);
    expect(r).toEqual({ ok: false, reason });
  });
});

describe("webhook events never activate", () => {
  it("maps events to controlled outcomes", () => {
    expect(desktopWebhookAction("PAYMENT.CAPTURE.COMPLETED")).toBe("verify_and_record");
    expect(desktopWebhookAction("PAYMENT.CAPTURE.DENIED")).toBe("failed");
    expect(desktopWebhookAction("PAYMENT.CAPTURE.REFUNDED")).toBe("refunded");
    expect(desktopWebhookAction("BILLING.SUBSCRIPTION.ACTIVATED")).toBe("log_only");
  });
});
