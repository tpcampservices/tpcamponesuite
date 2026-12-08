ALTER TABLE public.plan_orders
 ADD COLUMN purchase_kind text NOT NULL DEFAULT 'legacy_cloud',
 ADD COLUMN wam_environment text,
 ADD COLUMN fulfilment_status text;
ALTER TABLE public.plan_orders ADD CONSTRAINT plan_orders_purchase_kind_check CHECK (purchase_kind IN ('legacy_cloud','desktop_test'));
ALTER TABLE public.plan_orders ADD CONSTRAINT plan_orders_desktop_test_isolation CHECK (purchase_kind <> 'desktop_test' OR (payment_provider = 'wam' AND payment_currency = 'TTD' AND wam_environment = 'staging' AND fulfilment_status = 'pending_fulfilment' AND access_start_date IS NULL AND access_expiry_date IS NULL AND organization_id IS NOT NULL));
COMMENT ON COLUMN public.plan_orders.purchase_kind IS 'Server-owned fulfilment discriminator; legacy records never become desktop test purchases implicitly.';
CREATE OR REPLACE FUNCTION public.record_wam_desktop_purchase_atomic(_order_id uuid, _payment_id text, _amount_cents integer, _currency text, _merchant_reference text, _status text, _terminal boolean, _transaction_id text, _completed_at timestamptz)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE;
BEGIN
 SELECT * INTO o FROM public.plan_orders WHERE id = _order_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
 IF o.purchase_kind <> 'desktop_test' OR o.wam_environment IS DISTINCT FROM 'staging' OR o.payment_provider IS DISTINCT FROM 'wam' THEN RAISE EXCEPTION 'wrong_purchase_purpose'; END IF;
 IF _currency IS DISTINCT FROM 'TTD' OR o.payment_currency IS DISTINCT FROM 'TTD' OR _amount_cents IS DISTINCT FROM o.payment_amount_cents OR _amount_cents <= 0 OR _payment_id IS DISTINCT FROM o.provider_reference OR _merchant_reference IS DISTINCT FROM o.merchant_reference OR _status IS DISTINCT FROM 'succeeded' OR _terminal IS DISTINCT FROM true THEN RAISE EXCEPTION 'unverified_payment'; END IF;
 IF o.payment_status = 'paid' THEN RETURN 'duplicate'; END IF;
 IF o.payment_status NOT IN ('created','processing','activating') THEN RAISE EXCEPTION 'invalid_order_state'; END IF;
 UPDATE public.plan_orders SET payment_status='paid', fulfilment_status='pending_fulfilment', paid_at=now(), provider_verified_at=now(), provider_status=_status, provider_transaction_id=_transaction_id, captured_amount=_amount_cents::numeric/100, captured_currency='TTD', capture_status=_status, captured_at=_completed_at, last_error=NULL WHERE id=_order_id;
 RETURN 'recorded';
END $$;
REVOKE ALL ON FUNCTION public.record_wam_desktop_purchase_atomic(uuid,text,integer,text,text,text,boolean,text,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_wam_desktop_purchase_atomic(uuid,text,integer,text,text,text,boolean,text,timestamptz) TO service_role;