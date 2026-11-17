-- Every table in the public schema is private: the Next.js server is the only
-- reader and writer. Some tables (the Prisma migration history and tables
-- created outside these migrations) still had row-level security disabled and
-- full grants for the browser roles. Deny them all, without touching any data.
DO $$
DECLARE
  target RECORD;
BEGIN
  FOR target IN
    SELECT c.relname
    FROM pg_class AS c
    WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', target.relname);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', target.relname);
  END LOOP;
END $$;

-- Tables added by later migrations start private too.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
