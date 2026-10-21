-- Live sync for the rest of the CMS.
--
-- The storefront and the admin subscribe to changes on these tables, but they
-- were never added to the realtime publication, so those subscriptions never
-- fired: edits to work, services and social links only showed after a reload,
-- and new leads didn't reach the admin inbox or its notification bell live.
-- Realtime still applies each table's RLS, so leads only reach signed-in admins.

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['projects', 'services', 'social_links', 'leads', 'whatsapp_leads']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = table_name
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', table_name);
    END IF;
  END LOOP;
END $$;
