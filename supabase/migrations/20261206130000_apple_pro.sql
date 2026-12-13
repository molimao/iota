BEGIN;

-- Keep each payment channel independent. Existing feature gates still read effective status/period_end.
ALTER TABLE public.watch_billing
  ADD COLUMN stripe_status text,
  ADD COLUMN stripe_period_end timestamptz,
  ADD COLUMN stripe_cancel_at_period_end boolean NOT NULL DEFAULT false,
  ADD COLUMN subscription_source text CHECK (subscription_source IN ('web','apple'));

UPDATE public.watch_billing SET stripe_status=status,stripe_period_end=period_end,
  stripe_cancel_at_period_end=cancel_at_period_end,
  subscription_source=CASE WHEN status IS NOT NULL THEN 'web' END;

CREATE TABLE public.watch_apple_subscriptions (
  original_id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purchased_at_ms bigint NOT NULL,
  signed_at_ms bigint NOT NULL,
  period_end timestamptz
);
CREATE INDEX watch_apple_subscriptions_owner ON public.watch_apple_subscriptions(user_id);
ALTER TABLE public.watch_apple_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.watch_apple_subscriptions FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.watch_apple_subscriptions TO service_role;

CREATE FUNCTION public.watch_update_effective_subscription(p_user uuid) RETURNS void
LANGUAGE sql SET search_path = public AS $$
  WITH apple AS (SELECT max(period_end) AS expiry FROM watch_apple_subscriptions WHERE user_id=p_user),
  choice AS (
    SELECT b.user_id, apple.expiry,
      (apple.expiry>now() AND (
        b.stripe_status IS NULL OR b.stripe_status NOT IN ('active','trialing')
        OR b.stripe_period_end IS NULL OR apple.expiry>b.stripe_period_end
      )) AS use_apple
    FROM watch_billing b CROSS JOIN apple WHERE b.user_id=p_user
  )
  UPDATE watch_billing b SET
    status=CASE WHEN c.use_apple THEN 'active' ELSE b.stripe_status END,
    period_end=CASE WHEN c.use_apple THEN c.expiry ELSE b.stripe_period_end END,
    cancel_at_period_end=CASE WHEN c.use_apple THEN false ELSE b.stripe_cancel_at_period_end END,
    subscription_source=CASE WHEN c.use_apple THEN 'apple' WHEN b.stripe_status IS NOT NULL THEN 'web' END
  FROM choice c WHERE b.user_id=c.user_id;
$$;
REVOKE ALL ON FUNCTION public.watch_update_effective_subscription(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.watch_apply_apple_subscription(p_user uuid,p_original text,p_purchased bigint,
  p_signed bigint,p_end timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,71051));
  INSERT INTO watch_apple_subscriptions AS a(original_id,user_id,purchased_at_ms,signed_at_ms,period_end)
    VALUES(p_original,p_user,p_purchased,p_signed,p_end)
  ON CONFLICT(original_id) DO UPDATE SET
    purchased_at_ms=excluded.purchased_at_ms,signed_at_ms=excluded.signed_at_ms,period_end=excluded.period_end
    WHERE a.user_id=excluded.user_id AND (a.purchased_at_ms,a.signed_at_ms)<=(excluded.purchased_at_ms,excluded.signed_at_ms);
  IF EXISTS(SELECT 1 FROM watch_apple_subscriptions WHERE original_id=p_original AND user_id<>p_user)
    THEN RAISE EXCEPTION 'apple_account_mismatch'; END IF;
  INSERT INTO watch_billing(user_id) VALUES(p_user) ON CONFLICT(user_id) DO NOTHING;
  PERFORM watch_update_effective_subscription(p_user);
END;
$$;
REVOKE ALL ON FUNCTION public.watch_apply_apple_subscription(uuid,text,bigint,bigint,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.watch_apply_apple_subscription(uuid,text,bigint,bigint,timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.watch_sync_subscription(p_event text, p_created bigint, p_user uuid,
  p_customer text,p_subscription text,p_status text,p_end timestamptz,p_cancel boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,71051));
  IF EXISTS (SELECT 1 FROM watch_stripe_events WHERE id=p_event) THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM watch_billing WHERE user_id=p_user AND stripe_customer=p_customer)
    THEN RAISE EXCEPTION 'customer_mismatch'; END IF;
  UPDATE watch_billing SET stripe_subscription=p_subscription,stripe_status=p_status,stripe_period_end=p_end,
    stripe_cancel_at_period_end=p_cancel,stripe_event_created=p_created,synced_at=now()
    WHERE user_id=p_user AND stripe_customer=p_customer AND stripe_event_created <= p_created
      AND (stripe_subscription IS NULL OR stripe_subscription=p_subscription
        OR stripe_status IN ('canceled','incomplete_expired') OR p_status='active');
  PERFORM watch_update_effective_subscription(p_user);
  INSERT INTO watch_stripe_events(id) VALUES(p_event);
END;
$$;

CREATE OR REPLACE FUNCTION public.watch_reserve_checkout(p_user uuid,p_interval text,p_customer text,p_locale text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r watch_billing;
BEGIN
  IF p_interval NOT IN ('month','year') OR p_customer !~ '^cus_[A-Za-z0-9]+$'
    OR p_locale NOT IN ('zh','zh-TW','en','ko','ja')
    THEN RAISE EXCEPTION 'invalid_checkout'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,71051));
  INSERT INTO watch_billing(user_id,stripe_customer) VALUES(p_user,p_customer) ON CONFLICT(user_id) DO NOTHING;
  IF EXISTS(SELECT 1 FROM watch_apple_subscriptions WHERE user_id=p_user AND period_end>now())
    THEN RAISE EXCEPTION 'billing_managed_by_apple'; END IF;
  SELECT * INTO r FROM watch_billing WHERE user_id=p_user FOR UPDATE;
  IF r.stripe_customer IS NULL THEN
    UPDATE watch_billing SET stripe_customer=p_customer WHERE user_id=p_user;
  ELSIF r.stripe_customer<>p_customer THEN RAISE EXCEPTION 'customer_mismatch'; END IF;
  IF r.stripe_status IS NOT NULL AND r.stripe_status NOT IN ('canceled','incomplete_expired')
    THEN RAISE EXCEPTION 'subscription_exists'; END IF;
  IF r.checkout_token IS NOT NULL AND r.checkout_expires_at>now() THEN
    IF r.checkout_interval<>p_interval THEN RAISE EXCEPTION 'checkout_pending'; END IF;
  ELSE
    UPDATE watch_billing SET checkout_token=gen_random_uuid(),checkout_expires_at=now()+interval '1 hour',
      checkout_interval=p_interval,checkout_locale=p_locale,checkout_session=NULL WHERE user_id=p_user;
  END IF;
  SELECT * INTO r FROM watch_billing WHERE user_id=p_user;
  RETURN jsonb_build_object('token',r.checkout_token,'expiresAt',floor(extract(epoch FROM r.checkout_expires_at)),
    'session',r.checkout_session,'locale',r.checkout_locale);
END;
$$;

COMMIT;
