BEGIN;
CREATE FUNCTION public.watch_iota_today_training() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  WITH bounds AS (
    SELECT date_trunc('day', now() AT TIME ZONE 'Asia/Hong_Kong') AT TIME ZONE 'Asia/Hong_Kong' AS start_at
  ), observations AS (
    SELECT h.device_id, h.sampled_at,
      CASE WHEN h.snapshot->'workerRunning' = 'true'::jsonb
        AND h.snapshot->'trainingState'->>'phase' = 'training'
        AND h.snapshot->'trainingState'->>'status' IN ('forward','backward')
        THEN (h.snapshot->'trainingState'->>'observedAt')::timestamptz END AS trained_at
    FROM watch_agent_history h CROSS JOIN bounds
    WHERE h.user_id=auth.uid() AND h.sampled_at BETWEEN start_at AND now()
      AND EXISTS (SELECT 1 FROM watch_device_agents a WHERE a.user_id=h.user_id AND a.device_id=h.device_id)
      AND EXISTS (SELECT 1 FROM watch_bindings b WHERE b.user_id=h.user_id AND b.device_id=h.device_id AND b.project='iota')
  ), summary AS (
    SELECT device_id, max(sampled_at) AS sampled_at,
      max(trained_at) FILTER (WHERE trained_at BETWEEN start_at AND sampled_at) AS trained_at
    FROM observations CROSS JOIN bounds GROUP BY device_id
  )
  SELECT coalesce(jsonb_object_agg(device_id::text, jsonb_build_object(
    'sampledAt', floor(extract(epoch FROM sampled_at)*1000)::bigint,
    'trainedAt', floor(extract(epoch FROM trained_at)*1000)::bigint
  )), '{}'::jsonb) FROM summary
$$;
REVOKE ALL ON FUNCTION public.watch_iota_today_training() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.watch_iota_today_training() TO authenticated;
COMMIT;
