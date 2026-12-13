BEGIN;
-- Active device rows already cascade. The read-only archive predates the account foreign key.
ALTER TABLE public.user_devices ADD CONSTRAINT user_devices_account_deletion_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE NOT VALID;
COMMIT;
