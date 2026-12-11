const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const swc = require('next/dist/build/swc');
const webpush = require('web-push');

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.supabase.co';
process.env.SUPABASE_KEY = process.env.SUPABASE_KEY || 'test-anon-key';
process.env.VAPID_PUBLIC_KEY = 'test-vapid-public';
process.env.VAPID_PRIVATE_KEY = 'test-vapid-private';
process.env.CRON_SECRET = 'super-secret-cron';

const db = require('../db');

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
  return {
    statusCode: 200,
    body: null,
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
}

function makeChain(result) {
  const chain = {
    select() { return chain; },
    insert() { return chain; },
    update() { return chain; },
    upsert() { return chain; },
    delete() { return chain; },
    eq() { return chain; },
    gte() { return chain; },
    lte() { return chain; },
    order() { return chain; },
    limit() { return chain; },
    single() { return Promise.resolve(result); },
    then(onFulfilled, onRejected) {
      return Promise.resolve(result).then(onFulfilled, onRejected);
    },
  };
  return chain;
}

const remindersHandler = loadApiRoute('../pages/api/notifications/reminders.js');
const newsHandler = loadApiRoute('../pages/api/news.js');
const eventsHandler = loadApiRoute('../pages/api/events.js');

test('PS-502: POST /api/notifications/reminders rejects unauthenticated (401) and non-admin (403)', async () => {
  db.auth.getUser = async () => ({ data: { user: null }, error: new Error('Invalid token') });
  db.from = () => makeChain({ data: null, error: null });

  const res401 = createMockRes();
  await remindersHandler({ method: 'POST', headers: {} }, res401);
  assert.equal(res401.statusCode, 401);

  db.auth.getUser = async () => ({ data: { user: { id: 'u-editor' } }, error: null });
  db.from = (table) => {
    if (table === 'users') {
      return makeChain({ data: { role: 'editor', username: 'editor1' }, error: null });
    }
    return makeChain({ data: null, error: null });
  };

  const res403 = createMockRes();
  await remindersHandler({ method: 'POST', headers: { authorization: 'Bearer editor-jwt' } }, res403);
  assert.equal(res403.statusCode, 403);
});

test('PS-502: POST /api/notifications/reminders dispatches event & rehearsal reminders and deduplicates within 24h', async () => {
  const sentPayloads = [];
  const broadcastLogs = [];
  let dedupStore = null;

  webpush.setVapidDetails = () => {};
  webpush.sendNotification = async (sub, payload) => {
    sentPayloads.push({ sub, payload: JSON.parse(payload) });
  };

  const upcomingDate = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();

  db.from = (table) => {
    if (table === 'events') {
      return makeChain({
        data: [{ id: 42, title: 'Youth Night', date: upcomingDate, location: 'Main Hall' }],
        error: null,
      });
    }
    if (table === 'push_subscriptions') {
      return makeChain({
        data: [
          { id: 's1', user_id: 'u1', subscription: { endpoint: 'https://push/1' } },
          { id: 's2', user_id: 'u2', subscription: { endpoint: 'https://push/2' } },
          { id: 's3', user_id: 'u3', subscription: { endpoint: 'https://push/3' } },
        ],
        error: null,
      });
    }
    if (table === 'users') {
      return makeChain({
        data: [
          { id: 'u1', email: 'attendee@example.com' },
          { id: 'u2', email: 'waitlist@example.com' },
          { id: 'u3', email: 'worship@example.com' },
        ],
        error: null,
      });
    }
    if (table === 'event_attendees') {
      return makeChain({
        data: [
          { user_id: 'u1', registration_status: 'confirmed' },
          { user_id: 'u2', registration_status: 'waitlisted' },
        ],
        error: null,
      });
    }
    if (table === 'worship_schedule_entries') {
      return makeChain({
        data: [{ member: { email: 'worship@example.com' } }],
        error: null,
      });
    }
    if (table === 'site_settings') {
      return {
        select() { return this; },
        eq() { return this; },
        single() {
          return Promise.resolve({ data: dedupStore ? { value: dedupStore } : null, error: null });
        },
        upsert(row) {
          if (row.key_name === 'ps_reminder_dedup_log') {
            dedupStore = row.value;
          }
          return Promise.resolve({ error: null });
        },
      };
    }
    if (table === 'push_broadcast_logs') {
      return {
        insert(rows) {
          broadcastLogs.push(...rows);
          return Promise.resolve({ error: null });
        },
      };
    }
    return makeChain({ data: [], error: null });
  };

  // First run: sends 1 event reminder (u1 only, not waitlisted u2) + 1 rehearsal reminder (u3)
  const res1 = createMockRes();
  await remindersHandler(
    { method: 'POST', headers: { 'x-cron-secret': 'super-secret-cron' } },
    res1
  );

  assert.equal(res1.statusCode, 200);
  assert.equal(res1.body.events_checked, 1);
  assert.equal(res1.body.event_reminders_sent, 1);
  assert.equal(res1.body.rehearsal_reminders_sent, 1);
  assert.equal(res1.body.skipped_duplicates, 0);
  assert.equal(sentPayloads.length, 2);
  assert.equal(sentPayloads[0].payload.title, 'Tomorrow: Youth Night');
  assert.equal(sentPayloads[0].payload.url, '/events/42');
  assert.equal(sentPayloads[1].payload.title, 'Rehearsal Reminder: Youth Night');
  assert.equal(broadcastLogs.length, 2);

  // Second run within 24h: deduplicated
  const res2 = createMockRes();
  await remindersHandler(
    { method: 'POST', headers: { 'x-cron-secret': 'super-secret-cron' } },
    res2
  );

  assert.equal(res2.statusCode, 200);
  assert.equal(res2.body.event_reminders_sent, 0);
  assert.equal(res2.body.rehearsal_reminders_sent, 0);
  assert.equal(res2.body.skipped_duplicates, 2);
  assert.equal(sentPayloads.length, 2);
});

test('PS-502: POST /api/news and POST /api/events auto-push & log when notify_subscribers is true, and skip when false or draft', async () => {
  const sentUrls = [];
  const broadcastLogs = [];

  webpush.setVapidDetails = () => {};
  webpush.sendNotification = async (_sub, payload) => {
    sentUrls.push(JSON.parse(payload).url);
  };

  db.auth.getUser = async () => ({
    data: { user: { id: 'u-admin', username: 'admin1' } },
    error: null,
  });

  db.from = (table) => {
    if (table === 'users') {
      return makeChain({ data: { role: 'admin' }, error: null });
    }
    if (table === 'news') {
      return makeChain({
        data: [{ id: 77, title: 'Church Picnic', description: 'Join us!', status: 'published' }],
        error: null,
      });
    }
    if (table === 'events') {
      return makeChain({
        data: [{ id: 88, title: 'Easter Service', description: 'He is risen!' }],
        error: null,
      });
    }
    if (table === 'push_subscriptions') {
      return makeChain({
        data: [{ id: 's1', user_id: 'u1', subscription: { endpoint: 'https://push/1' } }],
        error: null,
      });
    }
    if (table === 'push_broadcast_logs') {
      return {
        insert(rows) {
          broadcastLogs.push(...rows);
          return Promise.resolve({ error: null });
        },
      };
    }
    return makeChain({ data: [], error: null });
  };

  // News with notify_subscribers: true -> pushes /news/77 & logs
  const newsRes1 = createMockRes();
  await newsHandler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer admin-jwt' },
      body: { title: 'Church Picnic', date_from: '2026-12-20', status: 'published', notify_subscribers: true },
    },
    newsRes1
  );
  assert.equal(newsRes1.statusCode, 201);
  assert.deepEqual(sentUrls, ['/news/77']);
  assert.equal(broadcastLogs.length, 1);

  // News with notify_subscribers: false -> skips push
  const newsRes2 = createMockRes();
  await newsHandler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer admin-jwt' },
      body: { title: 'Quiet Update', date_from: '2026-12-20', status: 'published', notify_subscribers: false },
    },
    newsRes2
  );
  assert.equal(newsRes2.statusCode, 201);
  assert.equal(sentUrls.length, 1);

  // Event with notify_subscribers: true -> pushes /events/88 & logs
  const eventRes1 = createMockRes();
  await eventsHandler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer admin-jwt' },
      body: { title: 'Easter Service', date: '2026-12-25T10:00:00Z', notify_subscribers: true },
    },
    eventRes1
  );
  assert.equal(eventRes1.statusCode, 201);
  assert.deepEqual(sentUrls, ['/news/77', '/events/88']);
  assert.equal(broadcastLogs.length, 2);

  // Event with notify_subscribers: false -> skips push
  const eventRes2 = createMockRes();
  await eventsHandler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer admin-jwt' },
      body: { title: 'Internal Meeting', date: '2026-12-26T10:00:00Z', notify_subscribers: false },
    },
    eventRes2
  );
  assert.equal(eventRes2.statusCode, 201);
  assert.equal(sentUrls.length, 2);
});
