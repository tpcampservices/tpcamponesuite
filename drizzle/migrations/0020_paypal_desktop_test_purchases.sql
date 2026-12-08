-- W6.2C corrected migration 0020: PayPal sandbox USD desktop test purchases.
-- Additive. No existing row is modified. WAM clauses copied verbatim from deployed 0019.
ALTER TABLE public.plan_orders ADD COLUMN IF NOT EXISTS paypal_environment text;
ALTER TABLE public.plan_orders ADD CONSTRAINT plan_orders_paypal_environment_check
  CHECK (paypal_environment IS NULL OR paypal_environment = 'sandbox');

ALTER TABLE public.plan_orders DROP CONSTRAINT plan_orders_desktop_test_isolation;
ALTER TABLE public.plan_orders ADD CONSTRAINT plan_orders_desktop_test_isolation CHECK (purchase_kind <> 'desktop_test' OR (
  access_start_date IS NULL AND access_expiry_date IS NULL AND organization_id IS NOT NULL
  AND plan_id IS NOT DISTINCT FROM 'starter' AND addons IS NOT DISTINCT FROM '[]'::jsonb
  AND fulfilment_status IS NOT DISTINCT FROM 'pending_fulfilment'
  AND (
    (payment_provider IS NOT DISTINCT FROM 'wam' AND payment_currency IS NOT DISTINCT FROM 'TTD'
      AND wam_environment IS NOT DISTINCT FROM 'staging' AND exchange_rate IS NOT DISTINCT FROM 6.80::numeric
      AND paypal_environment IS NULL
      AND ((billing_period IS NOT DISTINCT FROM 'monthly' AND payment_amount_cents IS NOT DISTINCT FROM 34000)
        OR (billing_period IS NOT DISTINCT FROM 'yearly' AND payment_amount_cents IS NOT DISTINCT FROM 340000)))
    OR
    (payment_provider IS NOT DISTINCT FROM 'paypal' AND payment_currency IS NOT DISTINCT FROM 'USD'
      AND currency IS NOT DISTINCT FROM 'USD' AND paypal_environment IS NOT DISTINCT FROM 'sandbox'
      AND wam_environment IS NULL AND exchange_rate IS NULL
      AND ((billing_period IS NOT DISTINCT FROM 'monthly' AND payment_amount_cents IS NOT DISTINCT FROM 5000 AND total_amount IS NOT DISTINCT FROM 50::numeric)
        OR (billing_period IS NOT DISTINCT FROM 'yearly' AND payment_amount_cents IS NOT DISTINCT FROM 50000 AND total_amount IS NOT DISTINCT FROM 500::numeric)))
  )
));

CREATE OR REPLACE FUNCTION public.record_paypal_desktop_purchase_atomic(
  _order_id uuid, _paypal_order_id text, _capture_id text, _amount_cents integer,
  _currency text, _capture_status text, _completed_at timestamptz)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE o public.plan_orders%ROWTYPE;
BEGIN
  IF _capture_id IS NULL OR btrim(_capture_id) = '' THEN RAISE EXCEPTION 'missing_capture_id'; END IF;
  IF _paypal_order_id IS NULL OR btrim(_paypal_order_id) = '' THEN RAISE EXCEPTION 'missing_order_reference'; END IF;
  IF _completed_at IS NULL OR _completed_at > now() + interval '10 minutes' OR _completed_at < now() - interval '30 days'
    THEN RAISE EXCEPTION 'invalid_completed_at'; END IF;
  SELECT * INTO o FROM public.plan_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF o.purchase_kind IS DISTINCT FROM 'desktop_test' OR o.payment_provider IS DISTINCT FROM 'paypal'
     OR o.paypal_environment IS DISTINCT FROM 'sandbox' THEN RAISE EXCEPTION 'wrong_purchase_purpose'; END IF;
  IF o.paypal_order_id IS DISTINCT FROM _paypal_order_id THEN RAISE EXCEPTION 'order_reference_mismatch'; END IF;
  IF _currency IS DISTINCT FROM 'USD' OR o.payment_currency IS DISTINCT FROM 'USD'
     OR _amount_cents IS DISTINCT FROM o.payment_amount_cents OR _capture_status IS DISTINCT FROM 'COMPLETED'
     THEN RAISE EXCEPTION 'unverified_payment'; END IF;
  IF EXISTS (SELECT 1 FROM public.plan_orders WHERE id <> _order_id AND payment_provider = 'paypal'
             AND (provider_transaction_id = _capture_id OR paypal_capture_id = _capture_id)) THEN
    RAISE EXCEPTION 'capture_belongs_to_other_order'; END IF;
  IF o.payment_status = 'paid' THEN
    IF o.provider_transaction_id IS NOT DISTINCT FROM _capture_id THEN RETURN 'duplicate'; END IF;
    UPDATE public.plan_orders SET payment_status = 'review',
      last_error = 'Conflicting PayPal capture for an already-paid order' WHERE id = _order_id;
    RETURN 'conflict_review';
  END IF;
  IF o.payment_status NOT IN ('created', 'approved') THEN RAISE EXCEPTION 'ineligible_status:%', o.payment_status; END IF;
  UPDATE public.plan_orders SET payment_status = 'paid', fulfilment_status = 'pending_fulfilment',
    paid_at = now(), provider_verified_at = now(), provider_reference = _paypal_order_id,
    provider_transaction_id = _capture_id, paypal_capture_id = _capture_id, provider_status = _capture_status,
    captured_amount = _amount_cents::numeric / 100, captured_currency = 'USD', capture_status = _capture_status,
    captured_at = _completed_at, last_error = NULL
  WHERE id = _order_id;
  RETURN 'recorded';
END $$;

CREATE OR REPLACE FUNCTION public.mark_paypal_desktop_order_atomic(_order_id uuid, _new_status text, _reason text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE o public.plan_orders%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.plan_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF o.purchase_kind IS DISTINCT FROM 'desktop_test' OR o.payment_provider IS DISTINCT FROM 'paypal'
     OR o.paypal_environment IS DISTINCT FROM 'sandbox' THEN RAISE EXCEPTION 'wrong_purchase_purpose'; END IF;
  IF o.payment_status = _new_status THEN RETURN 'duplicate'; END IF;
  IF (_new_status IN ('failed', 'cancelled') AND o.payment_status IN ('created', 'approved'))
     OR (_new_status = 'refunded' AND o.payment_status IN ('paid', 'review')) THEN
    UPDATE public.plan_orders SET payment_status = _new_status, last_error = left(_reason, 500) WHERE id = _order_id;
    RETURN 'updated';
  END IF;
  RAISE EXCEPTION 'transition_not_allowed:%->%', o.payment_status, _new_status;
END $$;

REVOKE ALL ON FUNCTION public.record_paypal_desktop_purchase_atomic(uuid,text,text,integer,text,text,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_paypal_desktop_purchase_atomic(uuid,text,text,integer,text,text,timestamptz) TO service_role;
REVOKE ALL ON FUNCTION public.mark_paypal_desktop_order_atomic(uuid,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_paypal_desktop_order_atomic(uuid,text,text) TO service_role;