-- ============================================================================
-- TP-CAMP OneSuite — Migration 0021 — Unified financial safeguards
-- Release candidate: W6.2H.0-RC2 (controlled reconstruction under MD-17).
-- NOT APPROVED FOR THE SHARED DATABASE (MD-12 / gate G2). Isolated testing only.
-- This is a new reconstruction. It is not the unavailable RC1 file and does not
-- reuse RC1 checksums (MD-20).
-- Scope: provider-neutral settlement state, immutable movement ledger, event
-- register, reconciliation attempts, administrative decisions, test-only licence
-- fulfilment records and legacy-RPC bypass guards. No Founding Users, general
-- pricing or trial schema is included (W6-CORR-01 §5).
-- ============================================================================
BEGIN;

-- ---------------------------------------------------------------- 1. columns
ALTER TABLE public.plan_orders
  ADD COLUMN financial_model_version text NOT NULL DEFAULT 'v1_legacy',
  ADD COLUMN settlement_status text NOT NULL DEFAULT 'legacy_untracked',
  ADD COLUMN refund_status text NOT NULL DEFAULT 'legacy_untracked',
  ADD COLUMN reversal_status text NOT NULL DEFAULT 'legacy_untracked',
  ADD COLUMN dispute_status text NOT NULL DEFAULT 'legacy_untracked',
  ADD COLUMN reconciliation_status text NOT NULL DEFAULT 'legacy_untracked',
  ADD COLUMN financial_hold boolean NOT NULL DEFAULT false,
  ADD COLUMN financial_hold_reason text,
  ADD COLUMN financial_hold_placed_at timestamptz,
  ADD COLUMN financial_hold_placed_by uuid,
  ADD COLUMN quoted_amount_minor bigint,
  ADD COLUMN settlement_currency text,
  ADD COLUMN captured_minor bigint NOT NULL DEFAULT 0,
  ADD COLUMN refunded_minor bigint NOT NULL DEFAULT 0,
  ADD COLUMN reversed_minor bigint NOT NULL DEFAULT 0,
  ADD COLUMN recovered_minor bigint NOT NULL DEFAULT 0,
  ADD COLUMN net_settled_minor bigint NOT NULL DEFAULT 0,
  ADD COLUMN financial_state_version bigint NOT NULL DEFAULT 0;

ALTER TABLE public.plan_orders ADD CONSTRAINT plan_orders_financial_domains CHECK (
  financial_model_version IN ('v1_legacy','v2_unified')
  AND settlement_status IN ('legacy_untracked','awaiting_capture','captured','partially_refunded','refunded','reversed','failed')
  AND refund_status IN ('legacy_untracked','none','pending','partial','full','failed')
  AND reversal_status IN ('legacy_untracked','none','partial','full','recovered_partial','recovered_full')
  AND dispute_status IN ('legacy_untracked','none','open','resolved_won','resolved_lost')
  AND reconciliation_status IN ('legacy_untracked','pending','matched','discrepancy'));

-- DEF-15 / MD-14: legacy rows stay untracked, excluded from v2 totals, never given invented holds.
ALTER TABLE public.plan_orders ADD CONSTRAINT plan_orders_financial_balances CHECK (
  (financial_model_version = 'v1_legacy'
    AND settlement_status = 'legacy_untracked' AND refund_status = 'legacy_untracked'
    AND reversal_status = 'legacy_untracked' AND dispute_status = 'legacy_untracked'
    AND reconciliation_status = 'legacy_untracked' AND NOT financial_hold
    AND captured_minor = 0 AND refunded_minor = 0 AND reversed_minor = 0
    AND recovered_minor = 0 AND net_settled_minor = 0)
  OR
  (financial_model_version = 'v2_unified'
    AND settlement_status <> 'legacy_untracked' AND refund_status <> 'legacy_untracked'
    AND reversal_status <> 'legacy_untracked' AND dispute_status <> 'legacy_untracked'
    AND reconciliation_status <> 'legacy_untracked'
    AND quoted_amount_minor IS NOT NULL AND quoted_amount_minor > 0
    AND settlement_currency IS NOT NULL
    AND captured_minor >= 0 AND refunded_minor >= 0 AND reversed_minor >= 0 AND recovered_minor >= 0
    AND recovered_minor <= reversed_minor
    AND refunded_minor + reversed_minor - recovered_minor <= captured_minor
    AND net_settled_minor = captured_minor - refunded_minor - reversed_minor + recovered_minor
    AND (NOT financial_hold OR financial_hold_reason IS NOT NULL)));

-- 0020 isolation constraint: identical clauses, except v2 orders may move through
-- the licence lifecycle. The fixed 6.80 rate and fixed amounts are retained (C-3 / MD-28).
ALTER TABLE public.plan_orders DROP CONSTRAINT plan_orders_desktop_test_isolation;
ALTER TABLE public.plan_orders ADD CONSTRAINT plan_orders_desktop_test_isolation CHECK (purchase_kind <> 'desktop_test' OR (
  access_start_date IS NULL AND access_expiry_date IS NULL AND organization_id IS NOT NULL
  AND plan_id IS NOT DISTINCT FROM 'starter' AND addons IS NOT DISTINCT FROM '[]'::jsonb
  AND (fulfilment_status IS NOT DISTINCT FROM 'pending_fulfilment'
       OR (financial_model_version = 'v2_unified' AND fulfilment_status IN
           ('financially_eligible','fulfilment_approved','issued_test','administrative_review','revocation_review','revoked')))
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

-- ------------------------------------------------------- 2. merchant registry
CREATE TABLE public.payment_merchant_configurations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL CHECK (provider IN ('paypal','wam')),
  environment text NOT NULL CHECK (environment IN ('sandbox','staging','production')),
  merchant_id text NOT NULL CHECK (btrim(merchant_id) <> ''),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  active boolean NOT NULL DEFAULT false,
  verified_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, environment, merchant_id, currency));
CREATE UNIQUE INDEX payment_merchant_one_active ON public.payment_merchant_configurations (provider, environment, currency) WHERE active;
-- PayPal sandbox merchant verified in W6.2D. WAM staging identity unverified (DEF-22): seeded INACTIVE.
INSERT INTO public.payment_merchant_configurations (provider, environment, merchant_id, currency, active, verified_note) VALUES
 ('paypal','sandbox','48DA77MMJZAWJ','USD', true,  'Verified read-only in W6.2D'),
 ('wam','staging','UNVERIFIED-WAM-STAGING','TTD', false, 'Merchant identity unverified; payment-intent creation returns HTTP 500');

-- ------------------------------------------------------------ 3. event register
CREATE TABLE public.payment_financial_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL, environment text NOT NULL,
  provider_event_id text NOT NULL CHECK (btrim(provider_event_id) <> ''),
  event_type text NOT NULL, resource_reference text,
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  order_id uuid REFERENCES public.plan_orders(id),
  matching_status text NOT NULL CHECK (matching_status IN ('matched','unmatched')),
  processing_status text NOT NULL DEFAULT 'received' CHECK (processing_status IN ('received','retryable','completed')),
  processing_attempts integer NOT NULL DEFAULT 0 CHECK (processing_attempts >= 0),
  last_processing_reason text,
  movement_id uuid,
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, environment, provider_event_id));

-- ----------------------------------------------------------- 4. movement ledger
CREATE TABLE public.payment_financial_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.plan_orders(id),
  provider text NOT NULL, environment text NOT NULL,
  movement_type text NOT NULL CHECK (movement_type IN
    ('capture','capture_unexpected','refund','refund_pending','refund_failed','reversal','recovery','dispute_opened','dispute_resolved_won','dispute_resolved_lost')),
  provider_reference text NOT NULL CHECK (btrim(provider_reference) <> ''),
  related_capture_reference text,
  amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
  currency text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, environment, movement_type, provider_reference));
CREATE UNIQUE INDEX payment_capture_identity ON public.payment_financial_movements (provider, environment, provider_reference)
  WHERE movement_type IN ('capture','capture_unexpected');
ALTER TABLE public.payment_financial_events ADD CONSTRAINT financial_event_movement_fk FOREIGN KEY (movement_id) REFERENCES public.payment_financial_movements(id);
CREATE INDEX payment_financial_movements_order ON public.payment_financial_movements(order_id);

CREATE TABLE public.payment_reconciliation_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.plan_orders(id),
  source text NOT NULL CHECK (source IN ('provider_status_lookup','webhook_verification','administrative')),
  observed_status text NOT NULL, observed_amount_minor bigint, observed_currency text,
  result text NOT NULL CHECK (result IN ('matched','discrepancy','unavailable')),
  provider text NOT NULL, environment text NOT NULL, merchant_id text NOT NULL, resource_reference text NOT NULL,
  observed_refunded_minor bigint NOT NULL, observed_reversed_minor bigint NOT NULL, observed_recovered_minor bigint NOT NULL,
  evidence_sha256 text NOT NULL CHECK (evidence_sha256 ~ '^[0-9a-f]{64}$'),
  attempted_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE public.payment_administrative_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.plan_orders(id),
  actor_user_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('place_hold','release_hold','approve_fulfilment','record_test_issuance')),
  reason text NOT NULL CHECK (length(btrim(reason)) >= 5),
  financial_state_version bigint NOT NULL,
  decided_at timestamptz NOT NULL DEFAULT now());

-- ------------------------------------------------- 5. licence fulfilment (test)
-- MD-16: no signing. No token, key or signature column exists. Production trust domain
-- records cannot be created while MD-16 is in force.
CREATE TABLE public.desktop_licence_fulfilments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.plan_orders(id),
  trust_domain text NOT NULL CHECK (trust_domain IN ('sandbox')),
  package_key text NOT NULL, licence_months int NOT NULL CHECK (licence_months IN (1,12)),
  licensed_users int NOT NULL CHECK (licensed_users >= 1), devices int NOT NULL,
  status text NOT NULL CHECK (status IN ('approved','issued_test')),
  approved_by uuid NOT NULL, approved_at timestamptz NOT NULL DEFAULT now(),
  financial_state_version_at_approval bigint NOT NULL,
  test_issuance_reference text CHECK (test_issuance_reference IS NULL OR test_issuance_reference LIKE 'TEST-SYNTHETIC-%'),
  CHECK (devices = licensed_users),
  CHECK ((status = 'issued_test') = (test_issuance_reference IS NOT NULL)));

-- ------------------------------------------------------ 6. immutability guards
CREATE FUNCTION public.fin_append_only_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN RAISE EXCEPTION 'append_only_record:%', TG_TABLE_NAME; END $$;
CREATE TRIGGER payment_financial_movements_immutable BEFORE UPDATE OR DELETE ON public.payment_financial_movements FOR EACH ROW EXECUTE FUNCTION public.fin_append_only_guard();
CREATE TRIGGER payment_reconciliation_attempts_immutable BEFORE UPDATE OR DELETE ON public.payment_reconciliation_attempts FOR EACH ROW EXECUTE FUNCTION public.fin_append_only_guard();
CREATE TRIGGER payment_administrative_decisions_immutable BEFORE UPDATE OR DELETE ON public.payment_administrative_decisions FOR EACH ROW EXECUTE FUNCTION public.fin_append_only_guard();

CREATE FUNCTION public.fin_event_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'append_only_record:payment_financial_events'; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.provider IS DISTINCT FROM OLD.provider OR NEW.environment IS DISTINCT FROM OLD.environment
     OR NEW.provider_event_id IS DISTINCT FROM OLD.provider_event_id OR NEW.event_type IS DISTINCT FROM OLD.event_type
     OR NEW.payload_sha256 IS DISTINCT FROM OLD.payload_sha256 OR NEW.received_at IS DISTINCT FROM OLD.received_at
     OR NEW.resource_reference IS DISTINCT FROM OLD.resource_reference THEN RAISE EXCEPTION 'event_receipt_immutable'; END IF;
  IF current_setting('onesuite.financial_rpc',true) IS DISTINCT FROM 'on' THEN RAISE EXCEPTION 'event_requires_financial_rpc'; END IF;
  IF OLD.matching_status='matched' AND (NEW.matching_status IS DISTINCT FROM OLD.matching_status OR NEW.order_id IS DISTINCT FROM OLD.order_id)
     THEN RAISE EXCEPTION 'event_already_matched'; END IF;
  IF OLD.processing_status='completed' THEN RAISE EXCEPTION 'event_processing_completed'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER payment_financial_events_guard BEFORE UPDATE OR DELETE ON public.payment_financial_events FOR EACH ROW EXECUTE FUNCTION public.fin_event_guard();

CREATE FUNCTION public.fin_fulfilment_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_setting('onesuite.financial_rpc', true) IS DISTINCT FROM 'on' THEN RAISE EXCEPTION 'fulfilment_requires_financial_rpc'; END IF;
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'append_only_record:desktop_licence_fulfilments'; END IF;
  IF TG_OP = 'UPDATE' AND (NEW.order_id, NEW.trust_domain, NEW.package_key, NEW.licence_months, NEW.licensed_users, NEW.devices, NEW.approved_by, NEW.approved_at, NEW.financial_state_version_at_approval)
     IS DISTINCT FROM (OLD.order_id, OLD.trust_domain, OLD.package_key, OLD.licence_months, OLD.licensed_users, OLD.devices, OLD.approved_by, OLD.approved_at, OLD.financial_state_version_at_approval)
     THEN RAISE EXCEPTION 'fulfilment_terms_immutable'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER desktop_licence_fulfilments_guard BEFORE INSERT OR UPDATE OR DELETE ON public.desktop_licence_fulfilments FOR EACH ROW EXECUTE FUNCTION public.fin_fulfilment_guard();

-- DEF-20: every write to a v2 order must come through a v2 financial RPC. This blocks the
-- legacy RPCs (0012 apply_paid_order_atomic, 0018 WAM, 0020 PayPal) and direct writes.
CREATE FUNCTION public.fin_plan_order_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.financial_model_version = 'v2_unified' THEN
      IF NEW.settlement_status <> 'awaiting_capture' OR NEW.refund_status <> 'none' OR NEW.reversal_status <> 'none'
         OR NEW.dispute_status <> 'none' OR NEW.reconciliation_status <> 'pending' OR NEW.financial_hold
         OR NEW.captured_minor <> 0 OR NEW.refunded_minor <> 0 OR NEW.reversed_minor <> 0 OR NEW.recovered_minor <> 0
         OR NEW.net_settled_minor <> 0 OR NEW.financial_state_version <> 0 OR NEW.payment_status <> 'created'
         OR NEW.fulfilment_status IS DISTINCT FROM 'pending_fulfilment' OR NEW.purchase_kind <> 'desktop_test'
      THEN RAISE EXCEPTION 'invalid_v2_initial_state'; END IF;
      IF NEW.quoted_amount_minor IS DISTINCT FROM NEW.payment_amount_cents::bigint OR NEW.settlement_currency IS DISTINCT FROM NEW.payment_currency
      THEN RAISE EXCEPTION 'quote_mismatch'; END IF;
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.financial_model_version = 'v2_unified' THEN RAISE EXCEPTION 'v2_order_delete_forbidden'; END IF;
    RETURN OLD;
  END IF;
  IF NEW.financial_model_version IS DISTINCT FROM OLD.financial_model_version THEN RAISE EXCEPTION 'financial_model_version_immutable'; END IF;
  IF NEW.financial_model_version = 'v2_unified' THEN
    IF current_setting('onesuite.financial_rpc', true) IS DISTINCT FROM 'on' THEN RAISE EXCEPTION 'v2_order_requires_financial_rpc'; END IF;
    IF (NEW.quoted_amount_minor, NEW.settlement_currency, NEW.payment_amount_cents, NEW.payment_currency, NEW.plan_id, NEW.billing_period,
        NEW.exchange_rate, NEW.addons, NEW.total_amount, NEW.payment_provider, NEW.paypal_environment, NEW.wam_environment, NEW.organization_id, NEW.user_id, NEW.purchase_kind)
       IS DISTINCT FROM
       (OLD.quoted_amount_minor, OLD.settlement_currency, OLD.payment_amount_cents, OLD.payment_currency, OLD.plan_id, OLD.billing_period,
        OLD.exchange_rate, OLD.addons, OLD.total_amount, OLD.payment_provider, OLD.paypal_environment, OLD.wam_environment, OLD.organization_id, OLD.user_id, OLD.purchase_kind)
    THEN RAISE EXCEPTION 'quote_terms_immutable'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER plan_orders_financial_guard BEFORE INSERT OR UPDATE OR DELETE ON public.plan_orders FOR EACH ROW EXECUTE FUNCTION public.fin_plan_order_guard();

-- ------------------------------------------------------------ 7. internal helpers
CREATE FUNCTION public.fin_enter() RETURNS void LANGUAGE sql SET search_path = '' AS $$ SELECT set_config('onesuite.financial_rpc','on',true) $$;
CREATE FUNCTION public.fin_leave() RETURNS void LANGUAGE sql SET search_path = '' AS $$ SELECT set_config('onesuite.financial_rpc','off',true) $$;

CREATE FUNCTION public.fin_lock_v2_order(_order_id uuid, _provider text, _environment text, _merchant_id text, _currency text)
RETURNS public.plan_orders LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE; env text;
BEGIN
  SELECT * INTO o FROM public.plan_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF o.financial_model_version <> 'v2_unified' THEN RAISE EXCEPTION 'legacy_order_not_tracked'; END IF;
  IF o.payment_provider IS DISTINCT FROM _provider THEN RAISE EXCEPTION 'provider_mismatch'; END IF;
  env := CASE o.payment_provider WHEN 'paypal' THEN o.paypal_environment WHEN 'wam' THEN o.wam_environment END;
  IF env IS DISTINCT FROM _environment THEN RAISE EXCEPTION 'environment_mismatch'; END IF;
  IF _currency IS DISTINCT FROM o.settlement_currency THEN RAISE EXCEPTION 'currency_mismatch'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.payment_merchant_configurations m WHERE m.provider = _provider AND m.environment = _environment
                 AND m.currency = _currency AND m.merchant_id = _merchant_id AND m.active) THEN
    IF EXISTS (SELECT 1 FROM public.payment_merchant_configurations m WHERE m.provider = _provider AND m.environment = _environment AND m.merchant_id = _merchant_id)
      THEN RAISE EXCEPTION 'merchant_inactive'; END IF;
    RAISE EXCEPTION 'merchant_mismatch';
  END IF;
  RETURN o;
END $$;

-- Ledger-derived balances and statuses (single source of truth).
CREATE FUNCTION public.fin_recompute(_order_id uuid, _hold_reason text) RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE; cap bigint; ref bigint; rev bigint; rec bigint; pend int; fail int; unexp int;
  disp text; adverse boolean; new_ful text; hold boolean; hreason text;
BEGIN
  SELECT * INTO o FROM public.plan_orders WHERE id = _order_id;
  SELECT coalesce(sum(amount_minor) FILTER (WHERE movement_type='capture'),0), coalesce(sum(amount_minor) FILTER (WHERE movement_type='refund'),0),
         coalesce(sum(amount_minor) FILTER (WHERE movement_type='reversal'),0), coalesce(sum(amount_minor) FILTER (WHERE movement_type='recovery'),0),
         count(*) FILTER (WHERE movement_type='refund_pending' AND provider_reference NOT IN
            (SELECT provider_reference FROM public.payment_financial_movements x WHERE x.order_id=_order_id AND x.movement_type IN ('refund','refund_failed'))),
         count(*) FILTER (WHERE movement_type='refund_failed'), count(*) FILTER (WHERE movement_type='capture_unexpected')
    INTO cap, ref, rev, rec, pend, fail, unexp FROM public.payment_financial_movements WHERE order_id = _order_id;
  -- Per-dispute terminal state; any unresolved dispute dominates (not receipt timestamps).
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.payment_financial_movements m WHERE m.order_id=_order_id AND m.movement_type='dispute_opened'
      AND NOT EXISTS (SELECT 1 FROM public.payment_financial_movements x WHERE x.order_id=m.order_id AND x.provider_reference=m.provider_reference AND x.movement_type IN ('dispute_resolved_won','dispute_resolved_lost'))) THEN 'open'
    WHEN EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='dispute_resolved_lost') THEN 'resolved_lost'
    WHEN EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='dispute_resolved_won') THEN 'resolved_won'
    ELSE 'none' END INTO disp;
  hold := o.financial_hold; hreason := o.financial_hold_reason;
  IF _hold_reason IS NOT NULL AND NOT hold THEN hold := true; hreason := _hold_reason; END IF;
  adverse := ref > 0 OR rev > rec OR rev > 0 OR disp <> 'none' OR unexp > 0 OR pend > 0 OR hold OR o.reconciliation_status = 'discrepancy';
  new_ful := o.fulfilment_status;
  IF adverse THEN
    IF new_ful IN ('pending_fulfilment','financially_eligible') AND (cap > 0) THEN new_ful := 'administrative_review';
    ELSIF new_ful IN ('fulfilment_approved','issued_test') THEN new_ful := 'revocation_review'; END IF; -- MD-02: review, never automatic revocation
  ELSIF new_ful = 'pending_fulfilment' AND cap > 0 AND cap - ref - rev + rec >= o.quoted_amount_minor AND o.reconciliation_status = 'matched' THEN
    new_ful := 'financially_eligible';
  END IF;
  UPDATE public.plan_orders SET
    captured_minor = cap, refunded_minor = ref, reversed_minor = rev, recovered_minor = rec, net_settled_minor = cap - ref - rev + rec,
    settlement_status = CASE WHEN cap = 0 THEN o.settlement_status WHEN rev > 0 AND rev > rec THEN 'reversed' WHEN ref >= cap THEN 'refunded'
                             WHEN ref > 0 THEN 'partially_refunded' ELSE 'captured' END,
    refund_status = CASE WHEN pend > 0 THEN 'pending' WHEN ref >= cap AND cap > 0 THEN 'full' WHEN ref > 0 THEN 'partial' WHEN fail > 0 THEN 'failed' ELSE 'none' END,
    reversal_status = CASE WHEN rev = 0 THEN 'none' WHEN rec >= rev THEN 'recovered_full' WHEN rec > 0 THEN 'recovered_partial'
                           WHEN rev >= cap - ref THEN 'full' ELSE 'partial' END,
    dispute_status = disp,
    reconciliation_status = CASE WHEN unexp > 0 THEN 'discrepancy' ELSE o.reconciliation_status END,
    financial_hold = hold, financial_hold_reason = hreason,
    financial_hold_placed_at = CASE WHEN hold AND NOT o.financial_hold THEN now() ELSE o.financial_hold_placed_at END,
    fulfilment_status = new_ful,
    payment_status = CASE WHEN cap > 0 AND o.payment_status IN ('created','approved','processing') THEN 'paid' ELSE o.payment_status END,
    financial_state_version = o.financial_state_version + 1, updated_at = now()
  WHERE id = _order_id;
END $$;

CREATE FUNCTION public.fin_require_super_admin(_actor uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path = '' AS $$
BEGIN
  -- DEF-13: evaluated at execution time, so a revoked privilege takes effect immediately; NULL fails closed.
  IF _actor IS NULL OR (auth.uid() IS NOT NULL AND auth.uid() IS DISTINCT FROM _actor) OR NOT coalesce(public.has_role(_actor, 'super_admin'::public.app_role), false) THEN RAISE EXCEPTION 'not_authorised'; END IF;
END $$;

-- ----------------------------------------------------------------- 8. RPCs
-- Receipt is not processing completion. A retry after receipt or lost response must still
-- reconcile/apply movements idempotently. Only completed financial processing may be skipped.
CREATE FUNCTION public.ingest_provider_financial_event_atomic(_provider text, _environment text, _event_id text, _event_type text, _resource_reference text, _payload_sha256 text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE existing public.payment_financial_events%ROWTYPE; oid_ uuid; matches integer;
BEGIN
  IF _provider NOT IN ('paypal','wam') OR _environment NOT IN ('sandbox','staging','production') THEN RAISE EXCEPTION 'invalid_provider_dimensions'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(_provider||':'||_environment||':'||_event_id,0));
  SELECT * INTO existing FROM public.payment_financial_events WHERE provider=_provider AND environment=_environment AND provider_event_id=_event_id FOR UPDATE;
  IF FOUND THEN
    IF (existing.payload_sha256, existing.event_type, existing.resource_reference) IS DISTINCT FROM (_payload_sha256,_event_type,_resource_reference)
       THEN RAISE EXCEPTION 'event_payload_conflict'; END IF;
    RETURN CASE WHEN existing.processing_status='completed' THEN 'duplicate_completed' ELSE 'duplicate_retryable' END;
  END IF;
  SELECT count(*) INTO matches FROM public.plan_orders o WHERE o.financial_model_version='v2_unified' AND o.payment_provider=_provider
    AND CASE _provider WHEN 'paypal' THEN o.paypal_environment ELSE o.wam_environment END = _environment
    AND _resource_reference IS NOT NULL AND (o.paypal_order_id=_resource_reference OR o.provider_reference=_resource_reference OR o.provider_transaction_id=_resource_reference);
  IF matches > 1 THEN RAISE EXCEPTION 'ambiguous_order_reference'; END IF;
  IF matches=1 THEN SELECT o.id INTO oid_ FROM public.plan_orders o WHERE o.financial_model_version='v2_unified' AND o.payment_provider=_provider
    AND CASE _provider WHEN 'paypal' THEN o.paypal_environment ELSE o.wam_environment END = _environment
    AND (o.paypal_order_id=_resource_reference OR o.provider_reference=_resource_reference OR o.provider_transaction_id=_resource_reference); END IF;
  INSERT INTO public.payment_financial_events (provider,environment,provider_event_id,event_type,resource_reference,payload_sha256,order_id,matching_status)
    VALUES (_provider,_environment,_event_id,_event_type,_resource_reference,_payload_sha256,oid_,CASE WHEN oid_ IS NULL THEN 'unmatched' ELSE 'matched' END);
  RETURN CASE WHEN oid_ IS NULL THEN 'recorded_unmatched' ELSE 'recorded' END;
END $$;

CREATE FUNCTION public.match_financial_event_atomic(_event_row_id uuid, _order_id uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE e public.payment_financial_events%ROWTYPE; o public.plan_orders%ROWTYPE;
BEGIN
  SELECT * INTO e FROM public.payment_financial_events WHERE id=_event_row_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'event_not_found'; END IF;
  IF e.matching_status='matched' THEN IF e.order_id=_order_id THEN RETURN 'duplicate'; END IF; RAISE EXCEPTION 'event_already_matched'; END IF;
  SELECT * INTO o FROM public.plan_orders WHERE id=_order_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF o.financial_model_version<>'v2_unified' OR o.payment_provider IS DISTINCT FROM e.provider THEN RAISE EXCEPTION 'provider_mismatch'; END IF;
  IF (CASE e.provider WHEN 'paypal' THEN o.paypal_environment ELSE o.wam_environment END) IS DISTINCT FROM e.environment THEN RAISE EXCEPTION 'environment_mismatch'; END IF;
  IF e.resource_reference IS NULL OR NOT (e.resource_reference IS NOT DISTINCT FROM o.paypal_order_id OR e.resource_reference IS NOT DISTINCT FROM o.provider_reference OR e.resource_reference IS NOT DISTINCT FROM o.provider_transaction_id)
    THEN RAISE EXCEPTION 'resource_not_correlated'; END IF;
  PERFORM public.fin_enter();
  UPDATE public.payment_financial_events SET matching_status='matched',order_id=_order_id WHERE id=_event_row_id;
  PERFORM public.fin_leave(); RETURN 'matched';
END $$;

CREATE FUNCTION public.record_financial_event_processing_atomic(_event_row_id uuid, _completed boolean, _movement_id uuid, _reason text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE e public.payment_financial_events%ROWTYPE; m public.payment_financial_movements%ROWTYPE;
BEGIN
  SELECT * INTO e FROM public.payment_financial_events WHERE id=_event_row_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'event_not_found'; END IF;
  IF e.processing_status='completed' THEN RETURN 'duplicate_completed'; END IF;
  IF _completed THEN
    SELECT * INTO m FROM public.payment_financial_movements WHERE id=_movement_id;
    IF NOT FOUND OR e.order_id IS DISTINCT FROM m.order_id OR e.provider IS DISTINCT FROM m.provider OR e.environment IS DISTINCT FROM m.environment
      THEN RAISE EXCEPTION 'event_movement_not_correlated'; END IF;
  END IF;
  PERFORM public.fin_enter();
  UPDATE public.payment_financial_events SET processing_status=CASE WHEN _completed THEN 'completed' ELSE 'retryable' END,
    processing_attempts=processing_attempts+1,last_processing_reason=left(_reason,500),movement_id=_movement_id WHERE id=_event_row_id;
  PERFORM public.fin_leave(); RETURN CASE WHEN _completed THEN 'completed' ELSE 'retryable' END;
END $$;

-- Provider references are linked once, after verified order creation. No price/quote mutation.
CREATE FUNCTION public.link_financial_provider_order_atomic(_order_id uuid,_provider text,_environment text,_merchant_id text,_resource_reference text,_currency text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE;
BEGIN
  o:=public.fin_lock_v2_order(_order_id,_provider,_environment,_merchant_id,_currency);
  IF _resource_reference IS NULL OR btrim(_resource_reference)='' THEN RAISE EXCEPTION 'missing_order_reference'; END IF;
  IF o.provider_reference IS NOT NULL THEN IF o.provider_reference=_resource_reference THEN RETURN 'duplicate'; END IF; RAISE EXCEPTION 'order_reference_immutable'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(_provider||':'||_environment||':'||_resource_reference,1));
  IF EXISTS (SELECT 1 FROM public.plan_orders WHERE id<>_order_id AND payment_provider=_provider AND
    CASE _provider WHEN 'paypal' THEN paypal_environment ELSE wam_environment END=_environment
    AND (provider_reference=_resource_reference OR paypal_order_id=_resource_reference)) THEN RAISE EXCEPTION 'order_reference_not_unique'; END IF;
  PERFORM public.fin_enter();
  UPDATE public.plan_orders SET provider_reference=_resource_reference,paypal_order_id=CASE WHEN _provider='paypal' THEN _resource_reference ELSE paypal_order_id END WHERE id=_order_id;
  PERFORM public.fin_leave(); RETURN 'linked';
END $$;

CREATE FUNCTION public.record_financial_failure_atomic(_order_id uuid,_provider text,_environment text,_merchant_id text,_currency text,_state text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE;
BEGIN
  o:=public.fin_lock_v2_order(_order_id,_provider,_environment,_merchant_id,_currency);
  IF _state NOT IN ('failed','cancelled') THEN RAISE EXCEPTION 'invalid_failure_state'; END IF;
  IF o.captured_minor>0 OR o.payment_status='paid' THEN RAISE EXCEPTION 'paid_order_failure_forbidden'; END IF;
  PERFORM public.fin_enter();
  UPDATE public.plan_orders SET payment_status=_state,settlement_status='failed',financial_state_version=financial_state_version+1 WHERE id=_order_id;
  PERFORM public.fin_leave(); RETURN 'recorded';
END $$;

CREATE FUNCTION public.record_financial_capture_atomic(_order_id uuid, _provider text, _environment text, _merchant_id text, _capture_id text, _amount_minor bigint, _currency text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE; prior public.payment_financial_movements%ROWTYPE; other uuid;
BEGIN
  IF _capture_id IS NULL OR btrim(_capture_id) = '' THEN RAISE EXCEPTION 'missing_capture_id'; END IF;
  IF _amount_minor IS NULL OR _amount_minor <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  o := public.fin_lock_v2_order(_order_id, _provider, _environment, _merchant_id, _currency);
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(_provider||':'||_environment||':'||_capture_id,2));
  SELECT order_id INTO other FROM public.payment_financial_movements WHERE provider=_provider AND environment=_environment
    AND provider_reference=_capture_id AND movement_type IN ('capture','capture_unexpected') LIMIT 1;
  IF other IS NOT NULL AND other <> _order_id THEN RAISE EXCEPTION 'capture_belongs_to_other_order'; END IF;
  SELECT * INTO prior FROM public.payment_financial_movements WHERE order_id=_order_id AND provider_reference=_capture_id AND movement_type IN ('capture','capture_unexpected');
  IF FOUND THEN
    IF prior.amount_minor <> _amount_minor THEN RAISE EXCEPTION 'amount_mismatch'; END IF;
    RETURN 'duplicate';
  END IF;
  PERFORM public.fin_enter();
  IF o.captured_minor > 0 OR EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='capture') THEN
    -- Unexpected additional capture: recorded for review, never counted, order held.
    INSERT INTO public.payment_financial_movements (order_id, provider, environment, movement_type, provider_reference, amount_minor, currency)
    VALUES (_order_id, _provider, _environment, 'capture_unexpected', _capture_id, _amount_minor, _currency);
    PERFORM public.fin_recompute(_order_id, 'unexpected_additional_capture');
    PERFORM public.fin_leave(); RETURN 'unexpected_capture_review';
  END IF;
  IF _amount_minor <> o.quoted_amount_minor THEN PERFORM public.fin_leave(); RAISE EXCEPTION 'amount_mismatch'; END IF;
  INSERT INTO public.payment_financial_movements (order_id, provider, environment, movement_type, provider_reference, amount_minor, currency)
  VALUES (_order_id, _provider, _environment, 'capture', _capture_id, _amount_minor, _currency);
  UPDATE public.plan_orders SET provider_transaction_id = coalesce(provider_transaction_id, _capture_id),
    paypal_capture_id = CASE WHEN _provider='paypal' THEN coalesce(paypal_capture_id, _capture_id) ELSE paypal_capture_id END,
    captured_amount = _amount_minor::numeric / 100, captured_currency = _currency, captured_at = coalesce(captured_at, now()), paid_at = coalesce(paid_at, now())
  WHERE id = _order_id;
  PERFORM public.fin_recompute(_order_id, NULL);
  PERFORM public.fin_leave(); RETURN 'recorded';
END $$;

CREATE FUNCTION public.record_financial_refund_atomic(_order_id uuid, _provider text, _environment text, _merchant_id text, _capture_id text, _refund_id text, _amount_minor bigint, _currency text, _state text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE; mtype text; prior public.payment_financial_movements%ROWTYPE;
BEGIN
  IF _state NOT IN ('completed','pending','failed') THEN RAISE EXCEPTION 'invalid_refund_state'; END IF;
  IF _refund_id IS NULL OR btrim(_refund_id) = '' THEN RAISE EXCEPTION 'missing_refund_id'; END IF;
  IF _amount_minor IS NULL OR _amount_minor <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  o := public.fin_lock_v2_order(_order_id, _provider, _environment, _merchant_id, _currency);
  IF NOT EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='capture' AND provider_reference=_capture_id)
    THEN RAISE EXCEPTION 'capture_not_correlated'; END IF;
  mtype := CASE _state WHEN 'completed' THEN 'refund' WHEN 'pending' THEN 'refund_pending' ELSE 'refund_failed' END;
  SELECT * INTO prior FROM public.payment_financial_movements WHERE provider=_provider AND environment=_environment AND movement_type=mtype AND provider_reference=_refund_id;
  IF FOUND THEN
    IF prior.order_id <> _order_id OR prior.amount_minor <> _amount_minor OR prior.related_capture_reference IS DISTINCT FROM _capture_id THEN RAISE EXCEPTION 'amount_mismatch'; END IF;
    RETURN 'duplicate';
  END IF;
  IF EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE provider=_provider AND environment=_environment AND movement_type IN ('refund','refund_pending','refund_failed') AND provider_reference=_refund_id
     AND (order_id<>_order_id OR amount_minor<>_amount_minor OR related_capture_reference IS DISTINCT FROM _capture_id)) THEN RAISE EXCEPTION 'refund_identity_conflict'; END IF;
  IF mtype<>'refund' AND EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='refund' AND provider_reference=_refund_id) THEN RAISE EXCEPTION 'refund_already_completed'; END IF;
  IF mtype = 'refund' AND o.refunded_minor + o.reversed_minor - o.recovered_minor + _amount_minor > o.captured_minor THEN RAISE EXCEPTION 'refund_exceeds_balance'; END IF;
  IF mtype = 'refund' AND EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='refund_failed' AND provider_reference=_refund_id)
    THEN RAISE EXCEPTION 'refund_already_failed'; END IF;
  PERFORM public.fin_enter();
  INSERT INTO public.payment_financial_movements (order_id, provider, environment, movement_type, provider_reference, related_capture_reference, amount_minor, currency)
  VALUES (_order_id, _provider, _environment, mtype, _refund_id, _capture_id, _amount_minor, _currency);
  PERFORM public.fin_recompute(_order_id, CASE WHEN mtype='refund' THEN 'refund_review' WHEN mtype='refund_pending' THEN 'refund_pending_review' ELSE NULL END);
  PERFORM public.fin_leave(); RETURN 'recorded';
END $$;

CREATE FUNCTION public.record_financial_reversal_atomic(_order_id uuid, _provider text, _environment text, _merchant_id text, _capture_id text, _reversal_id text, _amount_minor bigint, _currency text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE; prior public.payment_financial_movements%ROWTYPE;
BEGIN
  IF _amount_minor IS NULL OR _amount_minor <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  o := public.fin_lock_v2_order(_order_id, _provider, _environment, _merchant_id, _currency);
  IF NOT EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='capture' AND provider_reference=_capture_id)
    THEN RAISE EXCEPTION 'capture_not_correlated'; END IF;
  SELECT * INTO prior FROM public.payment_financial_movements WHERE provider=_provider AND environment=_environment AND movement_type='reversal' AND provider_reference=_reversal_id;
  IF FOUND THEN IF prior.amount_minor <> _amount_minor OR prior.order_id <> _order_id OR prior.related_capture_reference IS DISTINCT FROM _capture_id THEN RAISE EXCEPTION 'amount_mismatch'; END IF; RETURN 'duplicate'; END IF;
  IF o.refunded_minor + o.reversed_minor - o.recovered_minor + _amount_minor > o.captured_minor THEN RAISE EXCEPTION 'reversal_exceeds_balance'; END IF;
  PERFORM public.fin_enter();
  INSERT INTO public.payment_financial_movements (order_id, provider, environment, movement_type, provider_reference, related_capture_reference, amount_minor, currency)
  VALUES (_order_id, _provider, _environment, 'reversal', _reversal_id, _capture_id, _amount_minor, _currency);
  PERFORM public.fin_recompute(_order_id, 'reversal_chargeback');
  PERFORM public.fin_leave(); RETURN 'recorded';
END $$;

CREATE FUNCTION public.record_financial_dispute_atomic(_order_id uuid, _provider text, _environment text, _merchant_id text, _dispute_id text, _state text, _currency text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE; mtype text;
BEGIN
  IF _state NOT IN ('opened','resolved_won','resolved_lost') THEN RAISE EXCEPTION 'invalid_dispute_state'; END IF;
  o := public.fin_lock_v2_order(_order_id, _provider, _environment, _merchant_id, _currency);
  mtype := 'dispute_' || _state;
  IF mtype <> 'dispute_opened' AND NOT EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='dispute_opened' AND provider_reference=_dispute_id)
    THEN RAISE EXCEPTION 'dispute_not_opened'; END IF;
  IF EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE provider=_provider AND environment=_environment AND movement_type LIKE 'dispute_%' AND provider_reference=_dispute_id AND order_id<>_order_id) THEN RAISE EXCEPTION 'dispute_belongs_to_other_order'; END IF;
  IF EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE provider=_provider AND environment=_environment AND movement_type=mtype AND provider_reference=_dispute_id) THEN RETURN 'duplicate'; END IF;
  IF mtype<>'dispute_opened' AND EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND provider_reference=_dispute_id AND movement_type IN ('dispute_resolved_won','dispute_resolved_lost')) THEN RAISE EXCEPTION 'dispute_terminal_conflict'; END IF;
  PERFORM public.fin_enter();
  INSERT INTO public.payment_financial_movements (order_id, provider, environment, movement_type, provider_reference, amount_minor, currency)
  VALUES (_order_id, _provider, _environment, mtype, _dispute_id, 0, _currency);
  PERFORM public.fin_recompute(_order_id, 'dispute'); -- DEF-17: a won dispute keeps the hold until a Super Admin releases it
  PERFORM public.fin_leave(); RETURN 'recorded';
END $$;

CREATE FUNCTION public.record_financial_recovery_atomic(_order_id uuid, _provider text, _environment text, _merchant_id text, _reversal_id text, _recovery_id text, _amount_minor bigint, _currency text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE; prior public.payment_financial_movements%ROWTYPE;
BEGIN
  IF _amount_minor IS NULL OR _amount_minor <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  o := public.fin_lock_v2_order(_order_id, _provider, _environment, _merchant_id, _currency);
  SELECT * INTO prior FROM public.payment_financial_movements WHERE provider=_provider AND environment=_environment AND movement_type='recovery' AND provider_reference=_recovery_id;
  IF FOUND THEN IF prior.amount_minor <> _amount_minor OR prior.order_id <> _order_id THEN RAISE EXCEPTION 'amount_mismatch'; END IF; RETURN 'duplicate'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='reversal' AND provider_reference=_reversal_id) THEN RAISE EXCEPTION 'reversal_not_correlated'; END IF;
  IF _amount_minor + coalesce((SELECT sum(amount_minor) FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='recovery' AND related_capture_reference=_reversal_id),0) >
    (SELECT amount_minor FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='reversal' AND provider_reference=_reversal_id) THEN RAISE EXCEPTION 'recovery_exceeds_losses'; END IF;
  IF o.recovered_minor + _amount_minor > o.reversed_minor THEN RAISE EXCEPTION 'recovery_exceeds_losses'; END IF; -- DEF-18
  PERFORM public.fin_enter();
  INSERT INTO public.payment_financial_movements (order_id, provider, environment, movement_type, provider_reference, related_capture_reference, amount_minor, currency)
  VALUES (_order_id, _provider, _environment, 'recovery', _recovery_id, _reversal_id, _amount_minor, _currency);
  PERFORM public.fin_recompute(_order_id, NULL); -- hold preserved
  PERFORM public.fin_leave(); RETURN 'recorded';
END $$;

-- Full balance-vector reconciliation from independent provider resource retrieval.
-- Service caller MUST verify the provider response; a database cannot call PayPal/WAM.
-- Discrepancy resolution requires Super Admin and fresh matching evidence; it never releases the hold.
CREATE FUNCTION public.record_reconciliation_attempt_atomic(_order_id uuid,_provider text,_environment text,_merchant_id text,_resource_reference text,_currency text,
  _observed_status text,_captured bigint,_refunded bigint,_reversed bigint,_recovered bigint,_evidence_sha256 text,_resolve_actor uuid DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE; res text;
BEGIN
  o:=public.fin_lock_v2_order(_order_id,_provider,_environment,_merchant_id,_currency);
  IF _resource_reference IS NULL OR _resource_reference IS DISTINCT FROM o.provider_transaction_id THEN RAISE EXCEPTION 'resource_not_correlated'; END IF;
  res:=CASE WHEN _observed_status='unavailable' THEN 'unavailable' WHEN _observed_status='COMPLETED'
    AND (_captured,_refunded,_reversed,_recovered) IS NOT DISTINCT FROM (o.captured_minor,o.refunded_minor,o.reversed_minor,o.recovered_minor) AND o.captured_minor>0 THEN 'matched' ELSE 'discrepancy' END;
  PERFORM public.fin_enter();
  INSERT INTO public.payment_reconciliation_attempts (order_id,source,observed_status,observed_amount_minor,observed_currency,result,provider,environment,merchant_id,resource_reference,observed_refunded_minor,observed_reversed_minor,observed_recovered_minor,evidence_sha256)
  VALUES (_order_id,'provider_status_lookup',_observed_status,_captured,_currency,res,_provider,_environment,_merchant_id,_resource_reference,_refunded,_reversed,_recovered,_evidence_sha256);
  IF res='matched' AND o.reconciliation_status='discrepancy' THEN
    PERFORM public.fin_require_super_admin(_resolve_actor);
    IF EXISTS (SELECT 1 FROM public.payment_financial_movements WHERE order_id=_order_id AND movement_type='capture_unexpected') THEN RAISE EXCEPTION 'unresolved_extra_capture'; END IF;
    INSERT INTO public.payment_administrative_decisions (order_id,actor_user_id,decision,reason,financial_state_version)
      VALUES (_order_id,_resolve_actor,'resolve_discrepancy','Fresh independently verified matching provider evidence',o.financial_state_version);
  END IF;
  IF res IN ('matched','discrepancy') THEN UPDATE public.plan_orders SET reconciliation_status=res WHERE id=_order_id; END IF;
  PERFORM public.fin_recompute(_order_id,CASE WHEN res='discrepancy' THEN 'reconciliation_discrepancy' ELSE NULL END);
  PERFORM public.fin_leave(); RETURN res;
END $$;

CREATE FUNCTION public.place_financial_hold_atomic(_order_id uuid, _actor uuid, _reason text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE;
BEGIN
  PERFORM public.fin_require_super_admin(_actor);
  SELECT * INTO o FROM public.plan_orders WHERE id=_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF o.financial_model_version <> 'v2_unified' THEN RAISE EXCEPTION 'legacy_order_not_tracked'; END IF;
  IF o.financial_hold THEN RETURN 'duplicate'; END IF;
  PERFORM public.fin_enter();
  INSERT INTO public.payment_administrative_decisions (order_id, actor_user_id, decision, reason, financial_state_version) VALUES (_order_id, _actor, 'place_hold', _reason, o.financial_state_version);
  UPDATE public.plan_orders SET financial_hold_placed_by = _actor WHERE id=_order_id;
  PERFORM public.fin_recompute(_order_id, 'administrative:' || left(_reason, 200));
  PERFORM public.fin_leave(); RETURN 'placed';
END $$;

CREATE FUNCTION public.release_financial_hold_atomic(_order_id uuid, _actor uuid, _reason text, _expected_version bigint)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE;
BEGIN
  PERFORM public.fin_require_super_admin(_actor); -- MD-03
  SELECT * INTO o FROM public.plan_orders WHERE id=_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF o.financial_model_version <> 'v2_unified' THEN RAISE EXCEPTION 'legacy_order_not_tracked'; END IF;
  IF NOT o.financial_hold THEN RAISE EXCEPTION 'no_hold'; END IF;
  IF o.financial_state_version <> _expected_version THEN RAISE EXCEPTION 'stale_state'; END IF;
  IF o.dispute_status = 'open' THEN RAISE EXCEPTION 'dispute_open'; END IF;
  IF o.reversed_minor > o.recovered_minor THEN RAISE EXCEPTION 'unrecovered_reversal'; END IF;
  IF o.reconciliation_status <> 'matched' THEN RAISE EXCEPTION 'reconciliation_not_matched'; END IF;
  IF o.refund_status = 'pending' THEN RAISE EXCEPTION 'refund_pending'; END IF;
  IF o.net_settled_minor < o.quoted_amount_minor THEN RAISE EXCEPTION 'settlement_shortfall'; END IF;
  PERFORM public.fin_enter();
  INSERT INTO public.payment_administrative_decisions (order_id, actor_user_id, decision, reason, financial_state_version) VALUES (_order_id, _actor, 'release_hold', _reason, o.financial_state_version);
  UPDATE public.plan_orders SET financial_hold=false, financial_hold_reason=NULL, financial_hold_placed_at=NULL, financial_hold_placed_by=NULL,
    fulfilment_status = CASE WHEN fulfilment_status = 'administrative_review' THEN 'financially_eligible'
                             WHEN fulfilment_status = 'revocation_review' THEN (SELECT CASE f.status WHEN 'issued_test' THEN 'issued_test' ELSE 'fulfilment_approved' END FROM public.desktop_licence_fulfilments f WHERE f.order_id=_order_id)
                             ELSE fulfilment_status END,
    financial_state_version = financial_state_version + 1
  WHERE id=_order_id;
  PERFORM public.fin_leave(); RETURN 'released';
END $$;

CREATE FUNCTION public.approve_desktop_licence_fulfilment_atomic(_order_id uuid, _actor uuid, _reason text, _expected_version bigint)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.plan_orders%ROWTYPE; domain text;
BEGIN
  SELECT * INTO o FROM public.plan_orders WHERE id=_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  domain := CASE WHEN o.paypal_environment = 'sandbox' OR o.wam_environment = 'staging' THEN 'sandbox' ELSE 'production' END;
  IF domain <> 'sandbox' THEN RAISE EXCEPTION 'production_issuance_not_authorised'; END IF; -- MD-07 / MD-16
  PERFORM public.fin_require_super_admin(_actor); -- MD-10
  IF o.financial_model_version <> 'v2_unified' THEN RAISE EXCEPTION 'legacy_order_not_tracked'; END IF;
  IF EXISTS (SELECT 1 FROM public.desktop_licence_fulfilments WHERE order_id=_order_id) THEN RETURN 'duplicate'; END IF;
  IF o.financial_state_version <> _expected_version THEN RAISE EXCEPTION 'stale_state'; END IF;
  IF o.financial_hold OR o.fulfilment_status <> 'financially_eligible' OR o.dispute_status = 'open' OR o.net_settled_minor < o.quoted_amount_minor
    THEN RAISE EXCEPTION 'not_financially_eligible'; END IF;
  PERFORM public.fin_enter();
  -- Licence terms derived from the order, never from the caller.
  INSERT INTO public.desktop_licence_fulfilments (order_id, trust_domain, package_key, licence_months, licensed_users, devices, status, approved_by, financial_state_version_at_approval)
  VALUES (_order_id, domain, o.plan_id, CASE o.billing_period WHEN 'monthly' THEN 1 WHEN 'yearly' THEN 12 END, 1, 1, 'approved', _actor, o.financial_state_version);
  INSERT INTO public.payment_administrative_decisions (order_id, actor_user_id, decision, reason, financial_state_version) VALUES (_order_id, _actor, 'approve_fulfilment', _reason, o.financial_state_version);
  UPDATE public.plan_orders SET fulfilment_status='fulfilment_approved', financial_state_version = financial_state_version + 1 WHERE id=_order_id;
  PERFORM public.fin_leave(); RETURN 'approved';
END $$;

CREATE FUNCTION public.record_desktop_issuance_result_atomic(_order_id uuid, _actor uuid, _trust_domain text, _test_reference text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE f public.desktop_licence_fulfilments%ROWTYPE; o public.plan_orders%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.plan_orders WHERE id=_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  SELECT * INTO f FROM public.desktop_licence_fulfilments WHERE order_id=_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fulfilment_not_approved'; END IF;
  IF _trust_domain IS DISTINCT FROM f.trust_domain THEN RAISE EXCEPTION 'trust_domain_mismatch'; END IF;
  PERFORM public.fin_require_super_admin(_actor);
  IF f.status = 'issued_test' THEN IF f.test_issuance_reference = _test_reference THEN RETURN 'duplicate'; END IF; RAISE EXCEPTION 'already_issued'; END IF;
  IF o.financial_hold OR o.fulfilment_status <> 'fulfilment_approved' THEN RAISE EXCEPTION 'not_financially_eligible'; END IF;
  IF _test_reference IS NULL OR _test_reference NOT LIKE 'TEST-SYNTHETIC-%' THEN RAISE EXCEPTION 'signing_disabled_md16'; END IF;
  PERFORM public.fin_enter();
  UPDATE public.desktop_licence_fulfilments SET status='issued_test', test_issuance_reference=_test_reference WHERE id=f.id;
  INSERT INTO public.payment_administrative_decisions (order_id, actor_user_id, decision, reason, financial_state_version) VALUES (_order_id, _actor, 'record_test_issuance', 'Synthetic test issuance recorded', o.financial_state_version);
  UPDATE public.plan_orders SET fulfilment_status='issued_test', financial_state_version = financial_state_version + 1 WHERE id=_order_id;
  PERFORM public.fin_leave(); RETURN 'recorded';
END $$;

-- ------------------------------------------------------- 9. privileges and RLS
DO $$ DECLARE f text; BEGIN
  FOR f IN SELECT p.oid::regprocedure::text FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname IN
    ('fin_append_only_guard','fin_event_guard','fin_fulfilment_guard','fin_plan_order_guard','fin_enter','fin_leave','fin_lock_v2_order','fin_recompute','fin_require_super_admin',
     'ingest_provider_financial_event_atomic','match_financial_event_atomic','record_financial_event_processing_atomic','link_financial_provider_order_atomic','record_financial_failure_atomic','record_financial_capture_atomic','record_financial_refund_atomic','record_financial_reversal_atomic',
     'record_financial_dispute_atomic','record_financial_recovery_atomic','record_reconciliation_attempt_atomic','place_financial_hold_atomic','release_financial_hold_atomic',
     'approve_desktop_licence_fulfilment_atomic','record_desktop_issuance_result_atomic')
  LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f); END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.ingest_provider_financial_event_atomic(text,text,text,text,text,text), public.match_financial_event_atomic(uuid,uuid),
  public.record_financial_capture_atomic(uuid,text,text,text,text,bigint,text), public.record_financial_refund_atomic(uuid,text,text,text,text,text,bigint,text,text),
  public.record_financial_reversal_atomic(uuid,text,text,text,text,text,bigint,text), public.record_financial_dispute_atomic(uuid,text,text,text,text,text,text),
  public.record_financial_recovery_atomic(uuid,text,text,text,text,text,bigint,text), public.record_reconciliation_attempt_atomic(uuid,text,text,text,text,text,text,bigint,bigint,bigint,bigint,text,uuid),
  public.record_financial_event_processing_atomic(uuid,boolean,uuid,text),public.link_financial_provider_order_atomic(uuid,text,text,text,text,text),public.record_financial_failure_atomic(uuid,text,text,text,text,text),
  public.place_financial_hold_atomic(uuid,uuid,text), public.release_financial_hold_atomic(uuid,uuid,text,bigint),
  public.approve_desktop_licence_fulfilment_atomic(uuid,uuid,text,bigint), public.record_desktop_issuance_result_atomic(uuid,uuid,text,text) TO service_role;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['payment_merchant_configurations','payment_financial_events','payment_financial_movements','payment_reconciliation_attempts','payment_administrative_decisions','desktop_licence_fulfilments'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO service_role', t);
    EXECUTE format('CREATE POLICY "Super admins read %s" ON public.%I FOR SELECT TO authenticated USING (public.has_role(auth.uid(), %L::public.app_role))', t, t, 'super_admin'); -- MD-08
  END LOOP;
END $$;

COMMIT;
