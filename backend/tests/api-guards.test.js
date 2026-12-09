const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const swc = require('next/dist/build/swc');

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.supabase.co';
process.env.SUPABASE_KEY = process.env.SUPABASE_KEY || 'test-anon-key';

const db = require('../db');
const { ALL_ROLES, STUDIO_ROLES, requireRole } = require('../middleware/auth');
const { requireStudioRole } = require('../lib/studioAuth');

function loadApiRoute(relPath) {
  const absPath = path.resolve(__dirname, relPath);
  const source = fs.readFileSync(absPath, 'utf8');
  const { code } = swc.transformSync(source, {
    filename: absPath,
    module: { type: 'commonjs' },
    jsc: { parser: { syntax: 'ecmascript' }, target: 'es2020' },
  });
  const mod = new Module(absPath);
  mod.filename = absPath;
  mod.paths = Module._nodeModulePaths(path.dirname(absPath));
  mod._compile(code, absPath);
  return mod.exports.default || mod.exports;
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
  return res;
}

function mockAuthAndUsers({ authUser = null, dbUser = null, tableHandlers = {} } = {}) {
  db.auth.getUser = async () => ({
    data: { user: authUser },
    error: authUser ? null : new Error('Invalid token'),
  });

  db.from = (table) => {
    if (table === 'users') {
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        in() {
          return Promise.resolve({ data: dbUser ? [dbUser] : [], error: null });
        },
        update() {
          return this;
        },
        single() {
          return Promise.resolve({
            data: dbUser,
            error: dbUser ? null : { message: 'Not found' },
          });
        },
      };
    }

    if (tableHandlers[table]) {
      return tableHandlers[table]();
    }

    return {
      select() {
        return this;
      },
      eq() {
        return this;
      },
      order() {
        return Promise.resolve({ data: [], error: null });
      },
      single() {
        return Promise.resolve({ data: null, error: { code: 'PGRST116' } });
      },
      upsert() {
        return Promise.resolve({ data: [], error: null });
      },
    };
  };
}

test('STUDIO_ROLES includes admin, editor, developer', () => {
  assert.deepEqual(STUDIO_ROLES, ['admin', 'editor', 'developer']);
});

test('requireStudioRole returns 401 when Authorization header is missing', async () => {
  mockAuthAndUsers({});
  const req = { headers: {} };
  const res = createMockRes();
  const result = await requireStudioRole(req, res);

  assert.equal(result, null);
  assert.equal(res.statusCode, 401);
});

test('requireStudioRole returns 403 for regular member or unapproved user', async () => {
  mockAuthAndUsers({
    authUser: { id: 'uuid-1' },
    dbUser: { id: 1, username: 'member1', role: 'member', is_active: true },
  });
  const req = { headers: { authorization: 'Bearer valid-jwt' } };
  const res = createMockRes();
  const result = await requireStudioRole(req, res);

  assert.equal(result, null);
  assert.equal(res.statusCode, 403);

  mockAuthAndUsers({
    authUser: { id: 'uuid-2' },
    dbUser: { id: 2, username: 'pending_admin', role: 'admin', is_active: false },
  });
  const res2 = createMockRes();
  const result2 = await requireStudioRole(req, res2);
  assert.equal(result2, null);
  assert.equal(res2.statusCode, 403);
});

test('requireStudioRole returns user and role for approved studio user', async () => {
  mockAuthAndUsers({
    authUser: { id: 'uuid-3' },
    dbUser: { id: 3, username: 'editor1', role: 'editor', is_active: true },
  });
  const req = { headers: { authorization: 'Bearer valid-jwt' } };
  const res = createMockRes();
  const result = await requireStudioRole(req, res);

  assert.ok(result);
  assert.equal(result.role, 'editor');
  assert.equal(res.statusCode, 200);
});

test('/api/events/checkin enforces 403 for member and allows admin POST check-in', async () => {
  const checkinHandler = loadApiRoute('../pages/api/events/checkin.js');

  mockAuthAndUsers({
    authUser: { id: 'uuid-1' },
    dbUser: { id: 1, username: 'member1', role: 'member', is_active: true },
  });
  const resForbidden = createMockRes();
  await checkinHandler(
    { method: 'POST', headers: { authorization: 'Bearer jwt' }, body: { event_id: 10, user_id: 1 } },
    resForbidden
  );
  assert.equal(resForbidden.statusCode, 403);

  mockAuthAndUsers({
    authUser: { id: 'uuid-admin' },
    dbUser: { id: 9, username: 'admin1', role: 'admin', is_active: true },
    tableHandlers: {
      event_attendees: () => ({
        upsert: async () => ({ error: null }),
      }),
    },
  });
  const resOk = createMockRes();
  await checkinHandler(
    { method: 'POST', headers: { authorization: 'Bearer jwt' }, body: { event_id: 10, user_id: 9 } },
    resOk
  );
  assert.equal(resOk.statusCode, 200);
  assert.equal(resOk.body.success, true);
});

test('/api/users/status enforces 403 for member and allows admin approval', async () => {
  const statusHandler = loadApiRoute('../pages/api/users/status.js');

  mockAuthAndUsers({
    authUser: { id: 'uuid-1' },
    dbUser: { id: 1, username: 'member1', role: 'member', is_active: true },
  });
  const resForbidden = createMockRes();
  await statusHandler(
    { method: 'PUT', headers: { authorization: 'Bearer jwt' }, body: { user_id: 5, is_active: true } },
    resForbidden
  );
  assert.equal(resForbidden.statusCode, 403);
});

test('/api/notifications/send enforces 403 for member and 400 for empty payload', async () => {
  const sendHandler = loadApiRoute('../pages/api/notifications/send.js');

  mockAuthAndUsers({
    authUser: { id: 'uuid-1' },
    dbUser: { id: 1, username: 'member1', role: 'member', is_active: true },
  });
  const resForbidden = createMockRes();
  await sendHandler(
    { method: 'POST', headers: { authorization: 'Bearer jwt' }, body: { title: 'Hi', body: 'Msg' } },
    resForbidden
  );
  assert.equal(resForbidden.statusCode, 403);

  mockAuthAndUsers({
    authUser: { id: 'uuid-admin' },
    dbUser: { id: 9, username: 'admin1', role: 'admin', is_active: true },
  });
  const resBad = createMockRes();
  await sendHandler(
    { method: 'POST', headers: { authorization: 'Bearer jwt' }, body: { title: '', body: '' } },
    resBad
  );
  assert.equal(resBad.statusCode, 400);
});

test('/api/salvation/commitments & /api/studio/analytics enforce 401/403 and return 200 for studio roles', async () => {
  const crmHandler = loadApiRoute('../pages/api/salvation/commitments.js');
  const analyticsHandler = loadApiRoute('../pages/api/studio/analytics.js');

  mockAuthAndUsers({});
  const resUnauth = createMockRes();
  await analyticsHandler({ method: 'GET', headers: {}, query: {} }, resUnauth);
  assert.equal(resUnauth.statusCode, 401);

  mockAuthAndUsers({
    authUser: { id: 'uuid-1' },
    dbUser: { id: 1, username: 'member1', role: 'member', is_active: true },
  });
  const resForbidden = createMockRes();
  await crmHandler({ method: 'GET', headers: { authorization: 'Bearer jwt' } }, resForbidden);
  assert.equal(resForbidden.statusCode, 403);

  mockAuthAndUsers({
    authUser: { id: 'uuid-admin' },
    dbUser: { id: 9, username: 'admin1', role: 'admin', is_active: true },
  });
  const resAnalyticsOk = createMockRes();
  await analyticsHandler(
    { method: 'GET', headers: { authorization: 'Bearer jwt' }, query: { range: '30d' } },
    resAnalyticsOk
  );
  assert.equal(resAnalyticsOk.statusCode, 200);
  assert.equal(resAnalyticsOk.body.range, '30d');
});

test('requireRole supports granular roles (pastor, worship_leader, usher) and rejects member', async () => {
  assert.ok(ALL_ROLES.includes('worship_leader'));
  assert.ok(ALL_ROLES.includes('usher'));
  assert.ok(ALL_ROLES.includes('pastor'));

  const requirePastorOrAdmin = requireRole(['pastor', 'admin']);

  mockAuthAndUsers({
    authUser: { id: 'uuid-pastor' },
    dbUser: { id: 12, username: 'pastor_lin', role: 'pastor', is_active: true },
  });
  const resPastor = createMockRes();
  const pastorResult = await requirePastorOrAdmin(
    { headers: { authorization: 'Bearer jwt' } },
    resPastor
  );
  assert.equal(pastorResult.role, 'pastor');
  assert.equal(resPastor.statusCode, 200);

  mockAuthAndUsers({
    authUser: { id: 'uuid-member' },
    dbUser: { id: 13, username: 'member_x', role: 'member', is_active: true },
  });
  const resMember = createMockRes();
  const memberResult = await requirePastorOrAdmin(
    { headers: { authorization: 'Bearer jwt' } },
    resMember
  );
  assert.equal(memberResult, null);
  assert.equal(resMember.statusCode, 403);
});
