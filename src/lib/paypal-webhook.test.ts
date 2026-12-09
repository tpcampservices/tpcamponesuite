import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(), update: vi.fn(), rpc: vi.fn(), duplicate: false,
  record: vi.fn(), failure: vi.fn(), cloud: vi.fn(), load: vi.fn(), environment: "sandbox",
}));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: any) => options }));
vi.mock("@/lib/subscription.server", () => ({
  getPaypalCredentials: async () => ({ clientId: "public-test-id", clientSecret: "mock-only", webhookId: "mock-webhook", environment: mocks.environment }),
  requestPaypalToken: async () => ({ ok: true, token: "mock-token", apiBase: "https://mock.invalid" }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: mocks.rpc,
  from: (table: string) => {
    const result = { data: null, error: table === "paypal_webhook_events" && mocks.duplicate ? { code: "23505" } : null };
    const chain: any = {
      insert: (value: any) => { mocks.insert(table, value); return chain; },
      update: (value: any) => { mocks.update(table, value); return chain; },
      select: () => chain, eq: () => chain,
      single: async () => ({ data: { id: "diag" } }),
      maybeSingle: async () => ({ data: { id: "local", user_id: "user", purchase_kind: "desktop_test", payment_status: "created", paypal_order_id: "04J61306AC570314W" } }),
      then: (resolve: any) => Promise.resolve(result).then(resolve),
    };
    return chain;
  },
} }));
vi.mock("@/lib/paypal-desktop.server", () => ({
  loadDesktopOrderByPaypalId: mocks.load,
  verifyAndRecordDesktopCapture: mocks.record,
  verifyAndMarkDesktopFailure: mocks.failure,
}));
vi.mock("@/lib/access.server", () => ({ applyPaidOrder: mocks.cloud }));
import { Route } from "@/routes/api/public/paypal/webhook";
const post = (Route as any).server.handlers.POST;
const headers = {
  "paypal-auth-algo": "SHA256withRSA", "paypal-cert-url": "https://mock.invalid/cert",
  "paypal-transmission-id": "mock-transmission", "paypal-transmission-sig": "mock-signature",
  "paypal-transmission-time": "2026-12-09T04:39:00Z",
};
const event = (type: string, extra: any = {}) => ({
  id: "WH-MOCK-EVENT", event_type: type,
  resource: { id: "0VF455097Y763715T", supplementary_data: { related_ids: { order_id: "04J61306AC570314W" } }, ...extra },
});
const send = (body: any, signature = true) => post({ request: new Request("http://localhost/api/public/paypal/webhook", { method: "POST", headers: signature ? headers : {}, body: typeof body === "string" ? body : JSON.stringify(body) }) });

beforeEach(() => {
  vi.clearAllMocks(); mocks.duplicate = false; mocks.environment = "sandbox";
  mocks.load.mockResolvedValue({ id: "local", paypal_order_id: "04J61306AC570314W" });
  mocks.record.mockResolvedValue({ outcome: "reconciliation_hold", reason: "Migration approval pending" });
  mocks.failure.mockResolvedValue({ outcome: "updated" });
  vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => Response.json({ verification_status: "SUCCESS" })));
});

describe("W6.2F actual webhook handler", () => {
  it("rejects missing signatures without provider calls or writes", async () => {
    expect((await send(event("PAYMENT.CAPTURE.COMPLETED"), false)).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled(); expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("refuses a desktop event verified against live credentials", async () => {
    mocks.environment = "live";
    expect((await send(event("PAYMENT.CAPTURE.DECLINED"))).status).toBe(400);
    expect(mocks.failure).not.toHaveBeenCalled(); expect(mocks.record).not.toHaveBeenCalled();
  });
  it("rejects malformed JSON", async () => {
    expect((await send("{")).status).toBe(400); expect(fetch).not.toHaveBeenCalled();
  });
  it("requires the provider event id", async () => {
    expect((await send({ ...event("PAYMENT.CAPTURE.PENDING"), id: undefined })).status).toBe(400);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("does not accept a failed signature", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ verification_status: "FAILURE" }));
    expect((await send(event("PAYMENT.CAPTURE.COMPLETED"))).status).toBe(401);
    expect(mocks.record).not.toHaveBeenCalled(); expect(mocks.failure).not.toHaveBeenCalled();
  });
  it("does not accept a non-OK signature response containing SUCCESS", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ verification_status: "SUCCESS" }, { status: 500 }));
    expect((await send(event("PAYMENT.CAPTURE.COMPLETED"))).status).toBe(401);
    expect(mocks.record).not.toHaveBeenCalled();
  });
  it.each(["PAYMENT.CAPTURE.DECLINED", "PAYMENT.CAPTURE.DENIED"])("routes %s through independent verification", async (type) => {
    const response = await send(event(type)); expect(response.status).toBe(200);
    expect(mocks.failure).toHaveBeenCalledWith(expect.anything(), type, "0VF455097Y763715T");
    expect(mocks.cloud).not.toHaveBeenCalled();
  });
  it.each([
    ["partial refund", "PAYMENT.CAPTURE.REFUNDED", "5.00"],
    ["full refund", "PAYMENT.CAPTURE.REFUNDED", "50.00"],
    ["reversal", "PAYMENT.CAPTURE.REVERSED", "50.00"],
    ["pending refund", "PAYMENT.REFUND.PENDING", "50.00"],
    ["failed refund", "PAYMENT.REFUND.FAILED", "50.00"],
    ["pending capture", "PAYMENT.CAPTURE.PENDING", "50.00"],
    ["approval", "CHECKOUT.ORDER.APPROVED", "50.00"],
    ["dispute", "CUSTOMER.DISPUTE.CREATED", "50.00"],
    ["chargeback update", "CUSTOMER.DISPUTE.UPDATED", "50.00"],
  ])("retains %s without assuming a completed full refund or granting access", async (_name, type, value) => {
    expect((await send(event(type, { amount: { currency_code: "USD", value } }))).status).toBe(200);
    expect(mocks.record).not.toHaveBeenCalled(); expect(mocks.failure).not.toHaveBeenCalled();
    expect(mocks.update.mock.calls.some(([table]) => table === "plan_orders")).toBe(false);
    expect(mocks.insert).toHaveBeenCalledWith("paypal_webhook_events", expect.objectContaining({ event_type: type, payload: expect.objectContaining({ event_type: type }) }));
    expect(mocks.cloud).not.toHaveBeenCalled();
  });
  it("ignores duplicate events before financial reconciliation", async () => {
    mocks.duplicate = true;
    const response = await send(event("PAYMENT.CAPTURE.COMPLETED"));
    expect(await response.json()).toMatchObject({ duplicate: true });
    expect(mocks.record).not.toHaveBeenCalled();
  });
  it("holds a completed event without cloud activation", async () => {
    const response = await send(event("PAYMENT.CAPTURE.COMPLETED"));
    expect(await response.json()).toMatchObject({ applied: false, access_changed: false });
    expect(mocks.cloud).not.toHaveBeenCalled();
  });
  it("a delayed completion after a reversal is still held", async () => {
    await send(event("PAYMENT.CAPTURE.REVERSED"));
    const response = await send({ ...event("PAYMENT.CAPTURE.COMPLETED"), id: "WH-LATE-COMPLETION" });
    expect(await response.json()).toMatchObject({ applied: false, access_changed: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});