BEGIN;
CREATE TABLE public.watch_iota_official_training (
  day date NOT NULL,
  hotkey text NOT NULL,
  first_at timestamptz NOT NULL,
  last_at timestamptz NOT NULL,
  PRIMARY KEY (day,hotkey)
);
ALTER TABLE public.watch_iota_official_training ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.watch_iota_official_training FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.watch_iota_official_training_targets() RETURNS text[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT coalesce(array_agg(DISTINCT identifier),'{}'::text[])
  FROM watch_bindings WHERE project='iota'
$$;

CREATE FUNCTION public.watch_iota_official_training_record(p_samples jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE today date := (now() AT TIME ZONE 'Asia/Hong_Kong')::date;
BEGIN
  INSERT INTO watch_iota_official_training(day,hotkey,first_at,last_at)
  SELECT today, s.hotkey, min(s.observed_at), max(s.observed_at)
  FROM jsonb_to_recordset(p_samples) AS s(hotkey text,observed_at timestamptz)
  WHERE s.observed_at BETWEEN (today::timestamp AT TIME ZONE 'Asia/Hong_Kong') AND now()
    AND EXISTS (SELECT 1 FROM watch_bindings b WHERE b.project='iota' AND b.identifier=s.hotkey)
  GROUP BY s.hotkey
  ON CONFLICT (day,hotkey) DO UPDATE SET
    first_at=least(watch_iota_official_training.first_at,EXCLUDED.first_at),
    last_at=greatest(watch_iota_official_training.last_at,EXCLUDED.last_at)
  WHERE EXCLUDED.first_at < watch_iota_official_training.first_at
     OR EXCLUDED.last_at > watch_iota_official_training.last_at;
  DELETE FROM watch_iota_official_training WHERE day<today;
END $$;

CREATE FUNCTION public.watch_iota_official_training_today() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT coalesce(jsonb_object_agg(t.hotkey,
    jsonb_build_object('firstAt',t.first_at,'lastAt',t.last_at)),'{}'::jsonb)
  FROM watch_iota_official_training t
  WHERE t.day=(now() AT TIME ZONE 'Asia/Hong_Kong')::date
    AND EXISTS (
      SELECT 1 FROM watch_bindings b
      WHERE b.project='iota' AND b.user_id=auth.uid() AND b.identifier=t.hotkey
    )
$$;

REVOKE ALL ON FUNCTION public.watch_iota_official_training_targets(),
  public.watch_iota_official_training_record(jsonb),public.watch_iota_official_training_today()
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.watch_iota_official_training_targets(),
  public.watch_iota_official_training_record(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.watch_iota_official_training_today() TO authenticated;
COMMIT;
