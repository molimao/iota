-- Install after the sampling route and database functions are live.
SELECT cron.schedule(
  'watch-iota-official-training',
  '*/2 * * * *',
  $$SELECT iota_scheduler.dispatch('/api/iota/official-training/cron')$$
);
