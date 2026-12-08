import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { loadPaypalSdk } from "@/components/paypal-pay-button";
import {
  cancelPaypalDesktopOrder,
  capturePaypalDesktopOrder,
  createPaypalDesktopOrder,
  paypalDesktopAvailable,
} from "@/lib/paypal-desktop.functions";
import { PAYPAL_DESKTOP_PRICES, type DesktopPeriod } from "@/lib/paypal-desktop.core";

export function usePaypalDesktopAvailable(signedIn: boolean) {
  const check = useServerFn(paypalDesktopAvailable);
  const { data } = useQuery({ queryKey: ["paypal-desktop-available"], queryFn: () => check(), enabled: signedIn, staleTime: 60_000 });
  return data ?? { available: false, clientId: null };
}

// Super Admin sandbox testing only. WAM (TTD) stays switched off until its provider issue is fixed.
export function UnifiedDesktopCheckout({ period, clientId }: { period: DesktopPeriod; clientId: string }) {
  const [currency, setCurrency] = useState<"USD" | "TTD">("USD");
  const [result, setResult] = useState<{ status: string; note: string } | null>(null);
  const duration = period === "yearly" ? "12 months" : "1 month";
  const price = PAYPAL_DESKTOP_PRICES[period];

  return (
    <div className="rounded-lg border border-border bg-surface p-4 text-sm" data-testid="unified-desktop-checkout">
      <p className="eyebrow">Sandbox test checkout — not a live payment</p>
      <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment currency">
        {(["USD", "TTD"] as const).map((c) => (
          <button key={c} type="button" role="radio" aria-checked={currency === c} onClick={() => { setCurrency(c); setResult(null); }}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${currency === c ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"}`}>
            {c === "USD" ? "USD · PayPal" : "TTD · WAM"}
          </button>
        ))}
      </div>
      <dl className="mt-3 space-y-1.5">
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Licence</dt><dd>Starter desktop — {duration}</dd></div>
        {currency === "USD" && <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Amount</dt><dd className="font-semibold">US${price.total.toFixed(2)}</dd></div>}
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">
        One-time payment for a fixed-term desktop licence of {duration}. No automatic billing — renew manually when the term ends.
        Confirmed test payments stay pending licence fulfilment and do not activate cloud access.
      </p>
      {currency === "TTD" ? (
        <p className="mt-4 rounded-md border border-border p-3 text-xs" data-testid="wam-unavailable">
          TTD payments by WAM are temporarily unavailable while WAM resolves a provider issue.
        </p>
      ) : result ? (
        <p className={`mt-4 rounded-md border p-3 text-xs ${result.status === "paid" ? "border-primary" : "border-destructive text-destructive"}`} data-testid="paypal-result">
          {result.note}
        </p>
      ) : (
        <PaypalDesktopButtons period={period} clientId={clientId} onDone={setResult} />
      )}
    </div>
  );
}

function PaypalDesktopButtons({ period, clientId, onDone }: { period: DesktopPeriod; clientId: string; onDone: (r: { status: string; note: string }) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const create = useServerFn(createPaypalDesktopOrder);
  const capture = useServerFn(capturePaypalDesktopOrder);
  const cancel = useServerFn(cancelPaypalDesktopOrder);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let closed = false;
    let buttons: any;
    loadPaypalSdk(clientId, "USD").then(() => {
      if (closed || !ref.current) return;
      ref.current.innerHTML = "";
      buttons = (window as any).paypal.Buttons({
        style: { layout: "vertical", label: "pay" },
        createOrder: async () => (await create({ data: { period } })).paypalOrderId,
        onApprove: async (d: { orderID: string }) => {
          const r = await capture({ data: { paypalOrderId: d.orderID } });
          if (r.status === "declined") return (window as any).paypal && setError(r.note);
          onDone({ status: r.status, note: r.note });
        },
        onCancel: async (d: { orderID: string }) => {
          await cancel({ data: { paypalOrderId: d.orderID } }).catch(() => null);
          onDone({ status: "cancelled", note: "Payment cancelled. Nothing was charged." });
        },
        onError: (e: unknown) => setError(e instanceof Error ? e.message : "PayPal could not complete the payment."),
      });
      buttons.render(ref.current);
    }).catch((e) => setError(e.message));
    return () => { closed = true; buttons?.close?.(); };
  }, [period, clientId]);

  return (
    <div className="mt-4">
      <div ref={ref} data-testid="paypal-desktop-buttons" />
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
    </div>
  );
}
