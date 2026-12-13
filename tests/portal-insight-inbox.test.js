const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const path = require('node:path');
const test = require('node:test');
const express = require('express');
const createAdminController = require('../controllers/adminController');

const reportId = 'c0a80123-4567-489a-bcde-123456789abc';
const messageId = 'c0a80123-4567-489a-bcde-123456789abd';

async function withController(role, pool, callback) {
  const app = express();
  app.use(express.json());
  const middleware = (request, response, next) => {
    request.session = { role, email: 'member@students.isatu.edu.ph' };
    next();
  };
  app.use(createAdminController({
    path,
    crypto,
    publicDirectory: '',
    privateDirectory: '',
    pool,
    reportModel: {},
    draftModel: {},
    gasApi: { sendOfficerEmailNotification: async () => {} },
    sendPrivatePage: middleware,
    sendPrivateScript: middleware,
    normalizeEmail: (email) => email,
    getIdentityTag: () => 'member-identity',
    isIdentityBanned: async () => false,
    setSession: middleware,
    readSession: () => null,
    isAdminRole: (sessionRole) => sessionRole === 'admin' || sessionRole === 'superadmin',
    validateAdminSession: async () => true,
    requireSession: () => middleware,
    requirePageSession: () => middleware,
    requireBrowserRequest: middleware,
    handleDatabaseError: (error, response) => response.status(500).json({ error: error.message }),
    submissionLimiter: middleware,
    messageLimiter: middleware,
    sessionCookie: 'test',
  }));
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  try {
    await callback(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

function messageRow() {
  return {
    insight_id: reportId,
    chat_enabled: true,
    status: 'pending',
    is_anonymous: false,
    message_id: messageId,
    sender_role: 'officer',
    body: 'We received your Portal Insight.',
    is_unsent: false,
    created_at: '2026-12-13T10:00:00.000Z',
    sender_name: 'Officer',
    can_manage: false,
  };
}

test('student can load an owned Portal Insight conversation', async () => {
  let queryValues;
  await withController('user', {
    query: async (_sql, values) => {
      queryValues = values;
      return { rowCount: values[1] === 'member-identity' ? 1 : 0, rows: [messageRow()] };
    },
  }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/my/portal-insights/${reportId}/messages`);
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.messages[0].id, messageId);
    assert.equal(queryValues[1], 'member-identity');
  });
});

for (const role of ['admin', 'superadmin']) {
  test(`${role} can load a Portal Insight conversation`, async () => {
    await withController(role, {
      query: async () => ({ rowCount: 1, rows: [messageRow()] }),
    }, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/admin/portal-insights/${reportId}/messages`);
      const result = await response.json();

      assert.equal(response.status, 200);
      assert.equal(result.messages[0].id, messageId);
    });
  });
}
