BEGIN;
CREATE TABLE public.watch_ios_push_devices (
  token text NOT NULL CHECK (token ~ '^([0-9a-f]{2}){16,128}$'),
  environment text NOT NULL CHECK (environment IN ('sandbox', 'production')),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  PRIMARY KEY (token, environment)
);
CREATE INDEX watch_ios_push_devices_owner ON public.watch_ios_push_devices(user_id, environment);
ALTER TABLE public.watch_ios_push_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.watch_ios_push_devices FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.watch_ios_push_devices TO service_role;
COMMIT;
