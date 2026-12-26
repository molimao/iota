BEGIN;
-- One active incident per owner. Never send an alert for devices already silent at rollout.
CREATE TABLE public.watch_fleet_outages (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 incident uuid NOT NULL DEFAULT gen_random_uuid(),
 started_at timestamptz NOT NULL, latest_at timestamptz NOT NULL,
 affected integer NOT NULL, paired integer NOT NULL,
 ops_due timestamptz, ops_sent boolean NOT NULL DEFAULT false
);
ALTER TABLE public.watch_fleet_outages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.watch_fleet_outages FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.watch_fleet_tick(p_now timestamptz, p_ops boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE item record; result jsonb;
BEGIN
 UPDATE watch_fleet_outages o SET affected=(
  SELECT count(*) FROM watch_device_agents a WHERE a.user_id=o.user_id
   AND a.last_seen BETWEEN o.started_at AND o.latest_at);
 DELETE FROM watch_fleet_outages WHERE affected<3 OR latest_at<p_now-interval '7 days';

 FOR item IN
  SELECT user_id, min(last_seen) AS first_seen,max(last_seen) AS last_seen,count(*) AS devices
  FROM watch_device_agents
  WHERE last_seen BETWEEN p_now-interval '25 minutes' AND p_now-interval '10 minutes'
  GROUP BY user_id HAVING count(*)>=3
 LOOP
  PERFORM pg_advisory_xact_lock(hashtextextended(item.user_id::text,81011));
  DELETE FROM watch_fleet_outages WHERE user_id=item.user_id
    AND latest_at<item.first_seen-interval '15 minutes';
  INSERT INTO watch_fleet_outages(user_id,started_at,latest_at,affected,paired,ops_due)
    SELECT item.user_id,item.first_seen,item.last_seen,item.devices,count(*),p_now
    FROM watch_device_agents WHERE user_id=item.user_id
    ON CONFLICT(user_id) DO NOTHING;
  IF FOUND THEN
   INSERT INTO watch_pro_tasks(user_id,kind,task_key,recipient,locale,revision,data,created_at,available_at)
    SELECT a.id,'alert','fleet/'||o.incident,p.recipient,p.locale,p.revision,
     jsonb_build_object('fleet',o.incident,'affected',o.affected,'since',o.started_at),p_now,p_now
    FROM watch_fleet_outages o JOIN auth.users a ON a.id=o.user_id JOIN watch_pro_preferences p ON p.user_id=a.id
    WHERE o.user_id=item.user_id AND a.deleted_at IS NULL AND a.email_confirmed_at IS NOT NULL
     AND p.alerts AND p.recipient=a.email AND watch_project_device_limit(a.id)=100
     AND (SELECT count(*) FROM watch_pro_tasks WHERE user_id=a.id AND kind='alert'
       AND created_at>=date_trunc('day',p_now,'Asia/Shanghai'))<5;
  ELSE
   UPDATE watch_fleet_outages o SET latest_at=item.last_seen,
    affected=(SELECT count(*) FROM watch_device_agents a WHERE a.user_id=o.user_id
     AND a.last_seen BETWEEN o.started_at AND item.last_seen)
   WHERE o.user_id=item.user_id;
  END IF;
 END LOOP;
 IF NOT p_ops THEN RETURN '[]'; END IF;
 WITH due AS (
  UPDATE watch_fleet_outages SET ops_due=p_now+interval '2 minutes'
   WHERE NOT ops_sent AND ops_due<=p_now AND latest_at>=p_now-interval '30 minutes'
   RETURNING user_id,incident,affected,paired,started_at
 )
 SELECT coalesce(jsonb_agg(to_jsonb(due)),'[]') INTO result FROM due;
 RETURN result;
END $$;
CREATE FUNCTION public.watch_fleet_sent(p_incident uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 UPDATE watch_fleet_outages SET ops_sent=true WHERE incident=p_incident;
$$;
REVOKE ALL ON FUNCTION public.watch_fleet_tick(timestamptz,boolean),public.watch_fleet_sent(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.watch_fleet_tick(timestamptz,boolean),public.watch_fleet_sent(uuid) TO service_role;

-- Retain membership, revision, ownership, unsubscribe and daily cap checks in the existing queue.
DO $migration$
DECLARE fn text:=pg_get_functiondef('public.watch_pro_worker(text,jsonb)'::regprocedure);
BEGIN
 fn:=replace(fn,$old$WHEN q.kind='alert' THEN p.alerts AND EXISTS$old$,
  $new$WHEN q.kind='alert' AND q.data ? 'fleet' THEN p.alerts AND EXISTS (
    SELECT 1 FROM watch_fleet_outages o WHERE o.user_id=q.user_id
    AND o.incident::text=q.data->>'fleet' AND q.created_at>n-interval '20 minutes'
    AND (SELECT count(*) FROM watch_device_agents a WHERE a.user_id=o.user_id
         AND a.last_seen BETWEEN o.started_at AND o.latest_at)>=3)
   WHEN q.kind='alert' THEN p.alerts AND EXISTS$new$);
 fn:=replace(fn,$old$IF s.healthy_seen AND NOT s.notified$old$,
  $new$IF p_payload->'event'->>'reason'='iota_agent_offline' AND EXISTS (
     SELECT 1 FROM watch_fleet_outages o JOIN watch_device_agents a ON a.user_id=o.user_id
     JOIN watch_bindings b ON b.device_id=a.device_id AND b.user_id=a.user_id
     JOIN watch_pro_tasks g ON g.user_id=o.user_id AND g.kind='alert' AND g.task_key='fleet/'||o.incident
     WHERE o.user_id=u AND b.project='iota' AND b.identifier=p_payload->'event'->>'identifier'
       AND a.last_seen BETWEEN o.started_at AND o.latest_at AND g.status<>'failed') THEN
    UPDATE watch_alert_states SET notified=true WHERE user_id=u AND resource=source;
    RETURN 'false';
   END IF;
   IF s.healthy_seen AND NOT s.notified$new$);
 IF position('o.incident::text' in fn)=0 OR position('g.task_key' in fn)=0 THEN
  RAISE EXCEPTION 'fleet alert worker definition mismatch';
 END IF;
 EXECUTE fn;
END $migration$;
COMMIT;
