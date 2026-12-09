-- W6.2H.0-RC2 isolated baseline: Supabase-like scaffolding + public.plan_orders exactly as deployed through 0020.
-- Column list and constraints copied from a read-only inspection of the shared database (9 Dec 2026).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $$;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
CREATE TYPE public.app_role AS ENUM ('super_admin','admin','member');
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, role public.app_role NOT NULL, UNIQUE (user_id, role));
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
CREATE TABLE public.access_entitlements (user_id uuid PRIMARY KEY, workspace_id uuid, plan_id text, billing_period text, currency text, addons jsonb, seats_extra int, access_status text, status text, subscription_source text, payment_status text, access_start_date timestamptz, access_expiry_date timestamptz);
CREATE TYPE public.subscription_status AS ENUM ('active','expired','cancelled');
CREATE TABLE public.subscriptions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, tier smallint, status public.subscription_status, currency text, amount numeric, payment_reference text, payment_provider text, started_at timestamptz, expires_at timestamptz);
GRANT ALL ON public.access_entitlements, public.subscriptions, public.user_roles TO service_role;

CREATE TABLE public.plan_orders (
  id uuid NOT NULL DEFAULT gen_random_uuid(), user_id uuid NOT NULL, organization_id uuid, plan_id text NOT NULL,
  billing_period text NOT NULL, currency text NOT NULL, base_price numeric NOT NULL DEFAULT 0, add_on_total numeric NOT NULL DEFAULT 0,
  onboarding_fee numeric NOT NULL DEFAULT 0, total_amount numeric NOT NULL DEFAULT 0, addons jsonb NOT NULL DEFAULT '[]'::jsonb,
  paypal_order_id text, paypal_capture_id text, payment_status text NOT NULL DEFAULT 'created'::text,
  payment_provider text NOT NULL DEFAULT 'paypal'::text, access_start_date timestamptz, access_expiry_date timestamptz, paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), captured_amount numeric, captured_currency text,
  capture_status text, captured_at timestamptz, last_error text, provider_reference text, provider_transaction_id text, provider_status text,
  provider_verified_at timestamptz, payment_currency text, payment_amount numeric, payment_amount_cents integer, exchange_rate numeric,
  quote_fingerprint text, merchant_reference text, purchase_kind text NOT NULL DEFAULT 'legacy_cloud'::text, wam_environment text,
  fulfilment_status text, paypal_environment text,
  CONSTRAINT plan_orders_pkey PRIMARY KEY (id),
  CONSTRAINT plan_orders_paypal_order_id_key UNIQUE (paypal_order_id),
  CONSTRAINT plan_orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT plan_orders_exchange_rate_pos CHECK (((exchange_rate IS NULL) OR (exchange_rate > (0)::numeric))),
  CONSTRAINT plan_orders_payment_amount_cents_pos CHECK (((payment_amount_cents IS NULL) OR (payment_amount_cents > 0))),
  CONSTRAINT plan_orders_paypal_environment_check CHECK (((paypal_environment IS NULL) OR (paypal_environment = 'sandbox'::text))),
  CONSTRAINT plan_orders_purchase_kind_check CHECK ((purchase_kind = ANY (ARRAY['legacy_cloud'::text, 'desktop_test'::text])))
);
ALTER TABLE public.plan_orders ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.plan_orders TO service_role;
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
GRANT EXECUTE ON FUNCTION public.mark_paypal_desktop_order_atomic(uuid,text,text) TO service_role;CREATE OR REPLACE FUNCTION public.record_wam_desktop_purchase_atomic(_order_id uuid, _payment_id text, _amount_cents integer, _currency text, _merchant_reference text, _status text, _terminal boolean, _transaction_id text, _completed_at timestamptz)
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
-- Atomic, idempotent activation for non-PayPal providers. All three writes
-- commit together or not at all; a paid order is never applied twice.
CREATE OR REPLACE FUNCTION public.apply_paid_order_atomic(
  _order_id uuid, _provider text, _entitlement jsonb, _order_update jsonb, _subscription jsonb
) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE _o public.plan_orders%ROWTYPE;
BEGIN
  SELECT * INTO _o FROM public.plan_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  IF _o.payment_status = 'paid' THEN RETURN 'duplicate'; END IF;
  IF _o.payment_provider IS DISTINCT FROM _provider OR _provider = 'paypal' THEN
    RAISE EXCEPTION 'provider_mismatch';
  END IF;

  INSERT INTO public.access_entitlements AS e (
    user_id, workspace_id, plan_id, billing_period, currency, addons, seats_extra,
    access_status, status, subscription_source, payment_status, access_start_date, access_expiry_date)
  VALUES (
    (_entitlement->>'user_id')::uuid, NULLIF(_entitlement->>'workspace_id','')::uuid,
    _entitlement->>'plan_id', _entitlement->>'billing_period', _entitlement->>'currency',
    COALESCE(_entitlement->'addons','[]'::jsonb), COALESCE((_entitlement->>'seats_extra')::int,0),
    _entitlement->>'access_status', _entitlement->>'status', _entitlement->>'subscription_source',
    _entitlement->>'payment_status', (_entitlement->>'access_start_date')::timestamptz,
    (_entitlement->>'access_expiry_date')::timestamptz)
  ON CONFLICT (user_id) DO UPDATE SET
    workspace_id = EXCLUDED.workspace_id, plan_id = EXCLUDED.plan_id,
    billing_period = EXCLUDED.billing_period, currency = EXCLUDED.currency,
    addons = EXCLUDED.addons, seats_extra = EXCLUDED.seats_extra,
    access_status = EXCLUDED.access_status, status = EXCLUDED.status,
    subscription_source = EXCLUDED.subscription_source, payment_status = EXCLUDED.payment_status,
    access_start_date = EXCLUDED.access_start_date, access_expiry_date = EXCLUDED.access_expiry_date;

  UPDATE public.plan_orders SET
    payment_status = 'paid',
    paid_at = (_order_update->>'paid_at')::timestamptz,
    access_start_date = (_order_update->>'access_start_date')::timestamptz,
    access_expiry_date = (_order_update->>'access_expiry_date')::timestamptz,
    provider_reference = COALESCE(_order_update->>'provider_reference', provider_reference),
    provider_transaction_id = COALESCE(_order_update->>'provider_transaction_id', provider_transaction_id),
    provider_status = COALESCE(_order_update->>'provider_status', provider_status),
    provider_verified_at = COALESCE((_order_update->>'provider_verified_at')::timestamptz, provider_verified_at),
    captured_amount = COALESCE((_order_update->>'captured_amount')::numeric, captured_amount),
    captured_currency = COALESCE(_order_update->>'captured_currency', captured_currency),
    captured_at = COALESCE((_order_update->>'captured_at')::timestamptz, captured_at),
    capture_status = COALESCE(_order_update->>'capture_status', capture_status),
    last_error = NULL
  WHERE id = _order_id;

  IF NOT EXISTS (SELECT 1 FROM public.subscriptions WHERE payment_reference = _subscription->>'payment_reference') THEN
    INSERT INTO public.subscriptions (user_id, tier, status, currency, amount, payment_reference, payment_provider, started_at, expires_at)
    VALUES ((_subscription->>'user_id')::uuid, (_subscription->>'tier')::smallint, 'active'::public.subscription_status,
      _subscription->>'currency', (_subscription->>'amount')::numeric, _subscription->>'payment_reference',
      _subscription->>'payment_provider', (_subscription->>'started_at')::timestamptz, (_subscription->>'expires_at')::timestamptz);
  END IF;
  RETURN 'applied';
END $$;
REVOKE ALL ON FUNCTION public.apply_paid_order_atomic(uuid, text, jsonb, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_paid_order_atomic(uuid, text, jsonb, jsonb, jsonb) TO service_role;