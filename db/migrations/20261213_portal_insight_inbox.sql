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

DROP POLICY IF EXISTS boses_app_insights_access ON public.insights;
CREATE POLICY boses_app_insights_access
    ON public.insights
    FOR ALL
    TO boses_app
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS boses_app_insight_messages_access ON public.insight_messages;
CREATE POLICY boses_app_insight_messages_access
    ON public.insight_messages
    FOR ALL
    TO boses_app
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS boses_app_portal_insights_access ON public.portal_insights;
CREATE POLICY boses_app_portal_insights_access
    ON public.portal_insights
    FOR ALL
    TO boses_app
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS boses_app_concern_assignments_access ON public.concern_assignments;
CREATE POLICY boses_app_concern_assignments_access
    ON public.concern_assignments
    FOR ALL
    TO boses_app
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS boses_app_admins_read_access ON public.admins;
CREATE POLICY boses_app_admins_read_access
    ON public.admins
    FOR SELECT
    TO boses_app
    USING (true);

DROP POLICY IF EXISTS boses_app_restricted_message_identities_access
    ON public.restricted_message_identities;
CREATE POLICY boses_app_restricted_message_identities_access
    ON public.restricted_message_identities
    FOR ALL
    TO boses_app
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS boses_app_notifications_access ON public.notifications;
CREATE POLICY boses_app_notifications_access
    ON public.notifications
    FOR ALL
    TO boses_app
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS api_rate_limits_boses_app_access ON public.api_rate_limits;
CREATE POLICY api_rate_limits_boses_app_access
    ON public.api_rate_limits
    FOR ALL
    TO boses_app
    USING (true)
    WITH CHECK (true);

COMMIT;
