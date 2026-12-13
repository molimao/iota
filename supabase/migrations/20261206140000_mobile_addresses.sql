BEGIN;

CREATE FUNCTION public.watch_mobile_addresses() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH owner AS (SELECT auth.uid() AS id), addresses AS (
    SELECT b.project, b.identifier AS address, nullif(b.pool,'') AS provider, d.name
    FROM owner o JOIN watch_bindings b ON b.user_id=o.id
    JOIN watch_devices d ON d.id=b.device_id AND d.user_id=b.user_id
    WHERE b.project NOT IN ('gonka','ionet','vast')
    UNION ALL
    SELECT 'bnt', w.address, NULL, 'BNT 闲时挖矿'
    FROM owner o JOIN watch_idle_bnt_wallets w ON w.user_id=o.id
    UNION ALL
    SELECT 'xds', w.address, NULL, 'XDS 闲时挖矿'
    FROM owner o JOIN watch_xds_wallets w ON w.user_id=o.id WHERE w.address IS NOT NULL
  )
  SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.project, a.name, a.address), '[]'::jsonb)
  FROM addresses a;
$$;
REVOKE ALL ON FUNCTION public.watch_mobile_addresses() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.watch_mobile_addresses() TO authenticated;

COMMIT;
