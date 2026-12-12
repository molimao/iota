-- psql -XAtq -v worker_hash=... ; only the owner's local worker selects the account.
BEGIN READ ONLY;
SET LOCAL TIME ZONE 'Asia/Hong_Kong';
SET LOCAL statement_timeout='15s';
WITH local_agent AS (
 SELECT user_id,device_id FROM watch_device_agents
 WHERE encode(sha256(convert_to('iota-' || right(device_id::text,12),'UTF8')),'hex')=:'worker_hash'
 AND snapshot->>'platform'='darwin'
), bindings AS (
 SELECT device_id,user_id,count(*) over(partition by identifier) AS copies,
 count(*) over(partition by device_id) AS ids FROM watch_bindings
 WHERE project='iota' AND user_id=(SELECT user_id FROM local_agent)
), points AS (
 SELECT h.day,b.device_id,a.snapshot->>'platform' AS platform,(p->>'amount')::numeric amount
 FROM watch_pro_history h CROSS JOIN LATERAL jsonb_array_elements(h.device_reports) d
 CROSS JOIN LATERAL jsonb_array_elements(d#>'{deviceReport,projects}') p
 JOIN bindings b ON b.device_id::text=d->>'id' AND b.user_id=h.user_id AND b.copies=1 AND b.ids=1
 JOIN watch_devices w ON w.id=b.device_id AND w.user_id=b.user_id
 JOIN watch_device_agents a ON a.device_id=b.device_id AND a.user_id=b.user_id
 WHERE h.user_id=(SELECT user_id FROM local_agent) AND h.day BETWEEN current_date-14 AND current_date-1
 AND d#>>'{deviceReport,day}'=h.day::text
 AND h.day >= (w.created_at AT TIME ZONE 'Asia/Hong_Kong')::date
 AND p->>'project'='iota' AND p->>'partial'='false' AND p->>'known'='1' AND p->>'total'='1' AND p->>'amount' IS NOT NULL
), devices AS (
 SELECT device_id,platform,avg(amount) AS daily,count(*) FILTER (WHERE amount>0) AS paid_days
 FROM points GROUP BY device_id,platform
 HAVING count(DISTINCT day)=14 AND count(*)=14
), cohorts AS (
 SELECT daily,paid_days,label FROM devices
 CROSS JOIN LATERAL (VALUES ('all'),(CASE WHEN platform='darwin' THEN 'Mac' END),
   (CASE WHEN device_id=(SELECT device_id FROM local_agent) THEN 'local' END)) labels(label)
 WHERE label IS NOT NULL
), groups AS (
 SELECT label,count(*) AS devices,round(avg(daily),4) AS daily,
   round((percentile_cont(0.5) WITHIN GROUP (ORDER BY daily))::numeric,4) AS median,
   round(100*avg(paid_days)/14) AS earning_days_pct
 FROM cohorts GROUP BY label
)
SELECT jsonb_build_object('start',current_date-14,'end',current_date-1,
 'groups',jsonb_agg(to_jsonb(groups) ORDER BY label='all' DESC,label='Mac' DESC))
FROM groups;
ROLLBACK;
