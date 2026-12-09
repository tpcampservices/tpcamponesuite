import { describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc } }));
vi.mock("./subscription.server", () => ({ requestPaypalToken: vi.fn() }));
import { verifyAndRecordDesktopCapture } from "./paypal-desktop.server";

describe("actual desktop recording hold", () => {
  it.each(["created", "paid", "refunded", "review", "failed"])("cannot restore %s to paid or call the old atomic recorder", async (status) => {
    rpc.mockClear();
    const result = await verifyAndRecordDesktopCapture({
      id: "order", purchase_kind: "desktop_test", payment_provider: "paypal", paypal_environment: "sandbox",
      paypal_order_id: "04J61306AC570314W", merchant_reference: "test", payment_currency: "USD", payment_amount_cents: 5000,
      ...{ payment_status: status },
    });
    expect(result.outcome).toBe("reconciliation_hold"); expect(rpc).not.toHaveBeenCalled();
  });
});