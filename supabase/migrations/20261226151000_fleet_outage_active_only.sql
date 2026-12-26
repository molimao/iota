-- Only recount incidents that survive the seven-day retention window.
DO $migration$
DECLARE
 definition text := pg_get_functiondef('public.watch_fleet_tick(timestamptz,boolean)'::regprocedure);
 before text := $old$AND a.last_seen BETWEEN o.started_at AND o.latest_at);$old$;
 after text := $new$AND a.last_seen BETWEEN o.started_at AND o.latest_at)
 WHERE o.latest_at >= p_now - interval '7 days';$new$;
BEGIN
 IF strpos(definition, before) = 0 THEN
  RAISE EXCEPTION 'fleet_tick_definition_changed';
 END IF;
 EXECUTE replace(definition, before, after);
END
$migration$;
