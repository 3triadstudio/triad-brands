-- WhatsApp AI assistant.
--
-- The webhook at /api/whatsapp/webhook (src/routes/api.whatsapp.webhook.ts)
-- receives WhatsApp Cloud API messages, stores every inbound and outbound
-- message here, and lets Claude answer until a person takes over. It writes
-- with the service-role key, so only the admin inbox needs RLS policies.

CREATE TABLE public.whatsapp_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- The customer's WhatsApp ID (their number in international format, digits only).
  wa_id text NOT NULL UNIQUE,
  name text NOT NULL DEFAULT '',
  -- true once a person takes over: the bot stays silent until staff resume it.
  bot_paused boolean NOT NULL DEFAULT false,
  handoff_requested_at timestamptz,
  handoff_reason text NOT NULL DEFAULT '',
  -- Replies outside 24h of the customer's last message need an approved
  -- template, so the inbox uses this to know when free-form replies are allowed.
  last_inbound_at timestamptz,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  unread_count integer NOT NULL DEFAULT 0,
  lead_id uuid REFERENCES public.whatsapp_leads(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX whatsapp_conversations_last_message_idx
  ON public.whatsapp_conversations (last_message_at DESC);
CREATE TABLE public.whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.whatsapp_conversations(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  sender text NOT NULL CHECK (sender IN ('customer', 'bot', 'staff')),
  body text NOT NULL DEFAULT '',
  -- Meta's message ID. Unique so a webhook Meta retries is processed only once.
  wa_message_id text UNIQUE,
  status text NOT NULL DEFAULT 'received',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX whatsapp_messages_conversation_idx
  ON public.whatsapp_messages (conversation_id, created_at DESC);
-- Leads the bot captures link back to the chat they came from.
ALTER TABLE public.whatsapp_leads
  ADD COLUMN IF NOT EXISTS conversation_id uuid
  REFERENCES public.whatsapp_conversations(id) ON DELETE SET NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_conversations TO authenticated;
GRANT ALL ON public.whatsapp_conversations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_messages TO authenticated;
GRANT ALL ON public.whatsapp_messages TO service_role;
ALTER TABLE public.whatsapp_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage WhatsApp conversations" ON public.whatsapp_conversations
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage WhatsApp messages" ON public.whatsapp_messages
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));
CREATE TRIGGER whatsapp_conversations_updated_at BEFORE UPDATE ON public.whatsapp_conversations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['whatsapp_conversations', 'whatsapp_messages']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = table_name
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', table_name);
    END IF;
  END LOOP;
END $$;
