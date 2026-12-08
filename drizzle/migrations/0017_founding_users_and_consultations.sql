CREATE TABLE public.founding_user_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  email_normalized text NOT NULL,
  full_name text NOT NULL,
  country text,
  music_role text,
  marketing_consent boolean NOT NULL DEFAULT false,
  marketing_consent_at timestamptz,
  promo_terms_accepted boolean NOT NULL,
  promo_terms_version text NOT NULL,
  campaign_id text NOT NULL DEFAULT 'ONESUITE-LAUNCH-2027',
  offer_type text NOT NULL DEFAULT 'standard_30_days',
  promo_eligible boolean NOT NULL DEFAULT false,
  utm_source text, utm_medium text, utm_campaign text, utm_term text, utm_content text,
  landing_path text,
  status text NOT NULL DEFAULT 'registered',
  registered_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT founding_email_unique UNIQUE (email_normalized),
  CONSTRAINT founding_terms_required CHECK (promo_terms_accepted = true),
  CONSTRAINT founding_offer_type CHECK (offer_type IN ('founding_6_months','standard_30_days'))
);
GRANT SELECT ON public.founding_user_registrations TO authenticated;
GRANT ALL ON public.founding_user_registrations TO service_role;
ALTER TABLE public.founding_user_registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Super admins read founding registrations" ON public.founding_user_registrations
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'super_admin'));

-- Trusted timestamps and eligibility: never taken from the caller.
CREATE OR REPLACE FUNCTION public.founding_registration_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.registered_at := now();
  NEW.email_normalized := lower(btrim(NEW.email));
  NEW.campaign_id := 'ONESUITE-LAUNCH-2027';
  NEW.promo_eligible := NEW.registered_at <= timestamptz '2027-01-03 23:59:59.999-04';
  NEW.offer_type := CASE WHEN NEW.promo_eligible THEN 'founding_6_months' ELSE 'standard_30_days' END;
  NEW.marketing_consent_at := CASE WHEN NEW.marketing_consent THEN now() ELSE NULL END;
  NEW.status := 'registered';
  RETURN NEW;
END $$;
CREATE TRIGGER founding_registration_guard BEFORE INSERT ON public.founding_user_registrations
  FOR EACH ROW EXECUTE FUNCTION public.founding_registration_guard();

CREATE TABLE public.consultation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  country text,
  company text,
  music_role text,
  plan_interest text NOT NULL CHECK (plan_interest IN ('pro','institutional')),
  request_type text NOT NULL CHECK (request_type IN ('request_call','book_consultation','request_meeting','contact_team')),
  preferred_contact_method text NOT NULL CHECK (preferred_contact_method IN ('email','phone','whatsapp','video_call')),
  meeting_preference text,
  requirements text NOT NULL,
  campaign_id text NOT NULL DEFAULT 'ONESUITE-LAUNCH-2027',
  utm_source text, utm_medium text, utm_campaign text, utm_term text, utm_content text,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.consultation_requests TO authenticated;
GRANT ALL ON public.consultation_requests TO service_role;
ALTER TABLE public.consultation_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Super admins read consultation requests" ON public.consultation_requests
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'super_admin'));

CREATE OR REPLACE FUNCTION public.consultation_request_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.created_at := now();
  NEW.status := 'new';
  NEW.campaign_id := 'ONESUITE-LAUNCH-2027';
  RETURN NEW;
END $$;
CREATE TRIGGER consultation_request_guard BEFORE INSERT ON public.consultation_requests
  FOR EACH ROW EXECUTE FUNCTION public.consultation_request_guard();