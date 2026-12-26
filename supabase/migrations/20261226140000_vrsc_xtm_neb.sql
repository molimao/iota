BEGIN;

ALTER TABLE public.watch_bindings DROP CONSTRAINT watch_bindings_pool_check;
ALTER TABLE public.watch_bindings ADD CONSTRAINT watch_bindings_pool_check CHECK (
  (project='quantus' AND pool IN ('','2miners','kryptex')) OR
  (project='csd' AND pool='gpools') OR
  (project='bnt' AND pool='bntpool') OR
  (project='mds' AND pool='luckypool') OR
  (project='prl' AND pool IN ('kryptex','luckypool','peryn','pearlhash','herominers','pearlfortune','alphapool','pearlski')) OR
  (project IN ('xmr','xtm') AND pool='kryptex') OR
  (project='vrsc' AND pool='luckpool') OR
  (project='neb' AND pool='herominers') OR
  (project IN ('etc','rvn','zec','kas','erg','zeph','ethw') AND pool='2miners') OR
  (project='tsc' AND pool IN ('chain','tigerpool','boblabs','ariapool','luckypool','suprnova')) OR
  (project='btc' AND pool='ckpool') OR
  (project NOT IN ('quantus','csd','bnt','mds','prl','xmr','etc','rvn','zec','kas','erg','zeph','btc','ethw','tsc','vrsc','xtm','neb') AND pool='')
);

ALTER TABLE public.watch_bindings DROP CONSTRAINT watch_bindings_project_check;
ALTER TABLE public.watch_bindings ADD CONSTRAINT watch_bindings_project_check CHECK
  (project IN ('iota','xid','quantus','flyai','nosana','gonka','akash','ionet','vast','golem','noid','acurast','prl','xmr','etc','rvn','zec','kas','mds','bnt','csd','erg','zeph','btc','ethw','tsc','vrsc','xtm','neb'));

-- Preserve the installed plan limits and all existing ownership checks.
DO $migration$
DECLARE list_fn text; mutate_fn text;
BEGIN
  list_fn := pg_get_functiondef('public.watch_list_devices()'::regprocedure);
  list_fn := replace(list_fn, $q$('tsc')) AS p(project)$q$, $q$('tsc'),('vrsc'),('xtm'),('neb')) AS p(project)$q$);
  mutate_fn := pg_get_functiondef('public.watch_mutate_device(text,jsonb)'::regprocedure);
  mutate_fn := replace(mutate_fn, $q$WHEN 'tsc' THEN$q$, $q$WHEN 'vrsc' THEN b->>'identifier' ~ '^R[1-9A-HJ-NP-Za-km-z]{33}$'
      WHEN 'xtm' THEN b->>'identifier' ~ '^1[1-9A-HJ-NP-Za-km-z]{90}$'
      WHEN 'neb' THEN b->>'identifier' ~ '^neb1([023456789acdefghjklmnpqrstuvwxyz]{58}|q[023456789acdefghjklmnpqrstuvwxyz]{58})$'
      WHEN 'tsc' THEN$q$);
  mutate_fn := replace(mutate_fn, $q$CASE WHEN b->>'project'='tsc'$q$, $q$CASE WHEN b->>'project'='vrsc' THEN 'luckpool'
      WHEN b->>'project'='xtm' THEN 'kryptex' WHEN b->>'project'='neb' THEN 'herominers' WHEN b->>'project'='tsc'$q$);
  mutate_fn := replace(replace(replace(mutate_fn, '> 26', '> 29'), '>= 26', '>= 29'), '-- 26 matches', '-- 29 matches');
  IF list_fn NOT LIKE '%vrsc%' OR mutate_fn NOT LIKE '%WHEN ''vrsc'' THEN%' OR mutate_fn NOT LIKE '%''luckpool''%' THEN
    RAISE EXCEPTION 'unexpected fleet function definitions';
  END IF;
  EXECUTE list_fn;
  EXECUTE mutate_fn;
END
$migration$;
COMMIT;
