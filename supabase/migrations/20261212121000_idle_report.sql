BEGIN;
CREATE OR REPLACE FUNCTION public.watch_idle_bnt_activity() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE u uuid:=auth.uid(); start_at timestamptz:=date_trunc('day',now() AT TIME ZONE 'Asia/Hong_Kong') AT TIME ZONE 'Asia/Hong_Kong';
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'sign_in_required'; END IF;
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('deviceId',device_id,'at',sampled_at,'state',coalesce(snapshot#>>'{idleBnt,state}','unknown'),
      'rate',snapshot#>'{idleBnt,hashrate}', 'xds',snapshot#>>'{idleXds,state}',
      'xdsRate',snapshot#>'{idleXds,hashrate}', 'queueAt',snapshot#>>'{queue,observedAt}',
      'trainedAt',snapshot#>>'{iotaTrainingToday,lastAt}') ORDER BY device_id,sampled_at)
    FROM watch_agent_history WHERE user_id=u AND sampled_at>=start_at-interval '6 minutes'
      AND sampled_at<=now() ),'[]'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.watch_idle_bnt_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.watch_idle_bnt_activity() TO authenticated;
COMMIT;
