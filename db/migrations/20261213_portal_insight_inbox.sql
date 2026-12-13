BEGIN;

REVOKE ALL ON TABLE public.portal_insight_messages FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.portal_insight_messages TO boses_app;
GRANT UPDATE (id, body, is_unsent) ON TABLE public.portal_insight_messages TO boses_app;

DROP POLICY IF EXISTS portal_insight_messages_boses_app_access
    ON public.portal_insight_messages;
CREATE POLICY portal_insight_messages_boses_app_access
    ON public.portal_insight_messages
    FOR ALL
    TO boses_app
    USING (true)
    WITH CHECK (true);

COMMIT;
