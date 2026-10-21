-- Let non-admin roles that hold the `leads` / `dashboard` capability see what
-- the admin UI already shows them, and stream lead changes over Realtime.
-- Idempotent: safe to re-run. Admin-only policies from earlier migrations are
-- left in place (has_capability already returns true for admins).

-- (c) Internal notes column (already in the original leads table; kept for
-- databases created before it existed).
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS notes text;

-- (a) Capability-based access ------------------------------------------------

DROP POLICY IF EXISTS "Lead managers read leads" ON public.leads;
CREATE POLICY "Lead managers read leads"
ON public.leads FOR SELECT TO authenticated
USING ((SELECT public.has_capability(auth.uid(), 'leads')));

DROP POLICY IF EXISTS "Lead managers update leads" ON public.leads;
CREATE POLICY "Lead managers update leads"
ON public.leads FOR UPDATE TO authenticated
USING ((SELECT public.has_capability(auth.uid(), 'leads')))
WITH CHECK ((SELECT public.has_capability(auth.uid(), 'leads')));

DROP POLICY IF EXISTS "Lead managers read enquiries" ON public.whatsapp_leads;
CREATE POLICY "Lead managers read enquiries"
ON public.whatsapp_leads FOR SELECT TO authenticated
USING ((SELECT public.has_capability(auth.uid(), 'leads')));

DROP POLICY IF EXISTS "Lead managers update enquiries" ON public.whatsapp_leads;
CREATE POLICY "Lead managers update enquiries"
ON public.whatsapp_leads FOR UPDATE TO authenticated
USING ((SELECT public.has_capability(auth.uid(), 'leads')))
WITH CHECK ((SELECT public.has_capability(auth.uid(), 'leads')));

DROP POLICY IF EXISTS "Dashboard viewers read clicks" ON public.click_events;
CREATE POLICY "Dashboard viewers read clicks"
ON public.click_events FOR SELECT TO authenticated
USING ((SELECT public.has_capability(auth.uid(), 'dashboard')));

-- (b) Realtime ----------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'leads'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.leads;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'whatsapp_leads'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.whatsapp_leads;
  END IF;
END $$;
