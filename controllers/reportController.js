const express = require('express');
const { metric } = require('@vercel/functions');

module.exports = function createController(dependencies) {
  const { path, crypto, appUrl, publicDirectory, privateDirectory, pool, reportModel, draftModel, sendPrivatePage, sendPrivateScript, normalizeEmail, getIdentityTag, isIdentityBanned, setSession, readSession, isAdminRole, validateAdminSession, requireSession, requirePageSession, requireBrowserRequest, handleDatabaseError, submissionLimiter, messageLimiter, sessionCookie } = dependencies;
  const router = express.Router();



  router.get('/api/my/insights', requireSession('member'), async (request, response) => {
    try {
      const identityTag = getIdentityTag(request.session.email);
      const result = await reportModel.listForMember(identityTag);
      response.set('Cache-Control', 'no-store');
      response.json({ insights: result.rows });
    } catch (error) {
      return handleDatabaseError(error, response);
    }
  });

  router.get('/api/my/portal-insights', requireSession('member'), async (request, response) => {
    const startedAt = performance.now();
    let outcome = 'error';
    try {
      const result = await pool.query(
        `SELECT i.id, i.tracking_id, i.identity_hash, 'feedback'::text AS report_type,
                i.content, i.priority, i.is_anonymous, i.status, i.chat_enabled,
                i.created_at, i.updated_at,
                CASE
                  WHEN i.is_anonymous THEN 'Anonymous'
                  ELSE $2
                END AS sender_label,
                i.status_comment, i.status_comment_at,
                'portal_insight'::text AS storage_type
         FROM public.portal_insights AS i
         WHERE i.identity_hash = $1
         ORDER BY i.created_at DESC`,
        [getIdentityTag(request.session.email), request.session.email],
      );
      outcome = 'success';
      response.set('Cache-Control', 'no-store');
      response.json({ insights: result.rows });
    } catch (error) {
      return handleDatabaseError(error, response);
    } finally {
      metric('boses.inbox.portal_insights.reads', 1, { outcome });
      metric('boses.inbox.portal_insights.duration_ms', performance.now() - startedAt, { outcome });
    }
  });

  router.get('/api/my/drafts', requireSession('member'), async (request, response) => {
    try {
      const result = await draftModel.listForMember(getIdentityTag(request.session.email));
      response.set('Cache-Control', 'no-store');
      response.json({ drafts: result.rows });
    } catch (error) {
      return handleDatabaseError(error, response);
    }
  });

  router.post(
    '/api/my/drafts',
    requireSession('member'),
    requireBrowserRequest,
    async (request, response) => {
      const id = request.body?.id;
      const content = typeof request.body?.content === 'string' ? request.body.content.trim() : null;
      const { reportType, isAnonymous } = request.body || {};
      if ((id !== undefined && (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)))
        || content === null
        || content.length > 10000
        || !['concern', 'feedback'].includes(reportType)
        || typeof isAnonymous !== 'boolean') {
        return response.status(400).json({ error: 'Draft details are invalid.' });
      }
      try {
        const result = await draftModel.saveForMember(
          getIdentityTag(request.session.email),
          { id, content, reportType, isAnonymous },
        );
        if (result.rowCount === 0) {
          return response.status(404).json({ error: 'Draft not found.' });
        }
        response.status(id ? 200 : 201).json({ draft: result.rows[0] });
      } catch (error) {
        return handleDatabaseError(error, response);
      }
    },
  );

  router.delete(
    '/api/my/drafts/:id',
    requireSession('member'),
    requireBrowserRequest,
    async (request, response) => {
      const { id } = request.params;
      if (!/^[0-9a-f-]{36}$/i.test(id)) {
        return response.status(400).json({ error: 'Invalid draft ID.' });
      }
      try {
        const result = await draftModel.deleteForMember(getIdentityTag(request.session.email), id);
        if (result.rowCount === 0) {
          return response.status(404).json({ error: 'Draft not found.' });
        }
        response.json({ deleted: true });
      } catch (error) {
        return handleDatabaseError(error, response);
      }
    },
  );
  router.get('/api/tracker/:trackingId', async (request, response) => {
    response.set('Cache-Control', 'no-store');
    const trackingId = request.params.trackingId.toUpperCase();
    if (!/^BOSES-[A-F0-9]{8}$/.test(trackingId)) {
      return response.status(400).json({ error: 'Enter a valid BOSES tracking ID.' });
    }
    try {
      const result = await reportModel.getTrackerStatus(trackingId);
      if (result.rowCount === 0) {
        return response.status(404).json({ error: 'No report was found for that tracking ID.' });
      }
      response.set('Cache-Control', 'no-store');
      response.json({ insight: result.rows[0] });
    } catch (error) {
      return handleDatabaseError(error, response);
    }
  });


  return router;
};
