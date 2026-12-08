import { afterEach, describe, expect, it, vi } from "vitest";
import { WamPaymentSDK } from "@wamnow/payment-sdk";
import { quoteWamCheckout } from "./wam-checkout-run";
import { reconcileWamPayment, type ReconcileDeps } from "./wam-reconcile";
import type { WamOrderForReconcile, WamVerifiedStatus } from "./wam-checkout.core";

const selection = { planId: "starter", billingPeriod: "monthly", addons: [] } as const;
describe("W6.3A server-authoritative licence quotes", () => {
  it.each([["monthly", 34000], ["yearly", 340000]] as const)("%s has the management-specified TTD cents", async (billingPeriod, expected) => {
    const quote = await quoteWamCheckout({ readRate: async () => "6.80" }, { ...selection, addons: [], billingPeriod });
    expect(quote.ttdCents).toBe(expected);
  });
  it("refuses unapproved plans and add-ons", async () => {
    for (const input of [{...selection, planId:"pro", addons:[]}, {...selection, addons:[{id:"team_add",quantity:1}]}]) {
      await expect(quoteWamCheckout({readRate:async()=>"6.80"}, input as never)).rejects.toThrow("without add-ons");
    }
  });
});

// Real installed SDK with an intercepted HTTP transport, never a provider transaction.
describe("official SDK one-time TTD request", () => {
  afterEach(() => vi.unstubAllGlobals());
  it.each([34000, 340000])("serialises %i cents to the intent endpoint, never subscription parameters", async amountCents => {
    const fetchMock = vi.fn(async (_url: unknown, _init: RequestInit | undefined) => Response.json({ paymentId:"pi_test", checkoutUrl:"https://staging.billing.wam.money/pay/test",amountCents,currency:"TTD",status:"created" }));
    vi.stubGlobal("fetch", fetchMock);
    const sdk = new WamPaymentSDK({businessId:"00000000-0000-4000-8000-000000000001",apiKey:"synthetic-test-key-not-a-credential",environment:"staging"});
    await sdk.createPaymentIntent({ amountCents, currency:"TTD", orderReference:"isolated-test-order",idempotencyKey:"isolated-test-order",description:"Desktop licence test",returnUrl:"https://tpcamponesuite.app/payment/wam/result?order=isolated-test-order" });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("https://staging.billing.wam.money/api/public/payment-intents");
    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({amountCents,currency:"TTD",orderReference:"isolated-test-order",idempotencyKey:"isolated-test-order"});
    for (const field of ["interval","subscriptionId","setupFutureUsage","paymentMethodId","billingPeriod"]) expect(body).not.toHaveProperty(field);
  });
});

const payment: WamVerifiedStatus = {paymentId:"p",currency:"TTD",amountCents:34000,status:"succeeded",isTerminal:true,merchantReference:"ref",providerTransactionId:"tx",completedAt:null};
function deps(kind = "desktop_test") {
  let order: WamOrderForReconcile = {id:"o",purchase_kind:kind,wam_environment:"staging",payment_provider:"wam",payment_status:"created",provider_reference:"p",merchant_reference:"ref",payment_currency:"TTD",payment_amount_cents:34000};
  const d: ReconcileDeps = {
    getStatus:vi.fn(async()=>payment),findOrderByPaymentId:vi.fn(async()=>({...order})),
    claimForActivation:vi.fn(async()=>true),releaseClaim:vi.fn(),updateStatus:vi.fn(),recordRejection:vi.fn(),
    recordDesktopPurchase:vi.fn(async()=>{order={...order,payment_status:"paid"};return{applied:true};}),now:()=>new Date(),
  };
  return d;
}
describe("desktop fulfilment isolation", () => {
  it("records once without granting access, even on duplicate delivery", async()=>{
    const d=deps();
    expect(await reconcileWamPayment(d,{paymentId:"p"})).toMatchObject({outcome:"payment_recorded_pending_fulfilment",accessChanged:false});
    expect(await reconcileWamPayment(d,{paymentId:"p"})).toMatchObject({outcome:"already_paid",accessChanged:false});
    expect(d.recordDesktopPurchase).toHaveBeenCalledTimes(1);
  });
  it("legacy WAM orders require review and never reach payment-only or cloud fulfilment",async()=>{
    const d=deps("legacy_cloud");
    expect(await reconcileWamPayment(d,{paymentId:"p"})).toMatchObject({outcome:"legacy_order_review_required",accessChanged:false});
    expect(d.recordDesktopPurchase).not.toHaveBeenCalled();expect(d.claimForActivation).not.toHaveBeenCalled();
  });
  it("independent provider-status failure prevents recording",async()=>{
    const d=deps();vi.mocked(d.getStatus).mockRejectedValue(new Error("provider unavailable"));
    expect(await reconcileWamPayment(d,{paymentId:"p"})).toMatchObject({httpStatus:503,accessChanged:false});
    expect(d.recordDesktopPurchase).not.toHaveBeenCalled();
  });
});
