BEGIN;
CREATE OR REPLACE FUNCTION public.watch_capture_agent_history() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF NEW.last_seen IS NULL THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND NEW.last_seen IS NOT DISTINCT FROM OLD.last_seen THEN RETURN NEW; END IF;
  IF jsonb_typeof(NEW.snapshot->'appRunning')<>'boolean' OR jsonb_typeof(NEW.snapshot->'workerRunning')<>'boolean'
     OR NOT (NEW.snapshot ? 'appRunning' AND NEW.snapshot ? 'workerRunning') THEN RETURN NEW; END IF;
  INSERT INTO watch_agent_history(device_id,user_id,bucket,sampled_at,snapshot)
    VALUES(NEW.device_id,NEW.user_id,to_timestamp(floor(extract(epoch FROM NEW.last_seen)/300)*300),NEW.last_seen,
      jsonb_build_object('appRunning',NEW.snapshot->'appRunning','workerRunning',NEW.snapshot->'workerRunning',
        'queue',CASE WHEN jsonb_typeof(NEW.snapshot->'queue')='object' THEN
          jsonb_build_object('position',NEW.snapshot->'queue'->'position','observedAt',NEW.snapshot->'queue'->'observedAt') ELSE 'null'::jsonb END,
        'idleBnt',CASE WHEN jsonb_typeof(NEW.snapshot->'idleBnt')='object' THEN jsonb_build_object('state',NEW.snapshot->'idleBnt'->'state','hashrate',NEW.snapshot->'idleBnt'->'hashrate') ELSE 'null'::jsonb END,
        'idleXds',CASE WHEN jsonb_typeof(NEW.snapshot->'idleXds')='object'
          THEN jsonb_build_object('state',NEW.snapshot->'idleXds'->'state','hashrate',NEW.snapshot->'idleXds'->'hashrate') ELSE 'null'::jsonb END,
        'reason',CASE WHEN jsonb_typeof(NEW.snapshot->'reason')='object'
          THEN jsonb_build_object('code',NEW.snapshot->'reason'->'code','observedAt',NEW.snapshot->'reason'->'observedAt') ELSE 'null'::jsonb END,
        'iotaTrainingToday',NEW.snapshot->'iotaTrainingToday',
        'trainingState',CASE WHEN jsonb_typeof(NEW.snapshot->'trainingState')='object' THEN
          jsonb_build_object('phase',NEW.snapshot->'trainingState'->'phase','status',NEW.snapshot->'trainingState'->'status',
            'observedAt',NEW.snapshot->'trainingState'->'observedAt') ELSE 'null'::jsonb END))
    ON CONFLICT(device_id,bucket) DO UPDATE SET sampled_at=EXCLUDED.sampled_at,snapshot=EXCLUDED.snapshot;
  DELETE FROM watch_agent_history WHERE device_id=NEW.device_id AND sampled_at<now()-interval '7 days';
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.watch_iota_today_training() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  WITH bounds AS (
    SELECT date_trunc('day', now() AT TIME ZONE 'Asia/Hong_Kong') AT TIME ZONE 'Asia/Hong_Kong' AS start_at
  ), observations AS (
    SELECT h.device_id, h.sampled_at,
      (h.snapshot->'iotaTrainingToday'->>'lastAt')::timestamptz AS completed_at,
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
      greatest(
        max(completed_at) FILTER (WHERE completed_at BETWEEN start_at AND sampled_at),
        max(trained_at) FILTER (WHERE trained_at BETWEEN start_at AND sampled_at)
      ) AS trained_at
    FROM observations CROSS JOIN bounds GROUP BY device_id
  )
  SELECT coalesce(jsonb_object_agg(device_id::text, jsonb_build_object(
    'sampledAt', floor(extract(epoch FROM sampled_at)*1000)::bigint,
    'trainedAt', floor(extract(epoch FROM trained_at)*1000)::bigint
  )), '{}'::jsonb) FROM summary
$$;
COMMIT;
