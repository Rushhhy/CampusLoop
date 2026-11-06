import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.js';

test('account and contact workflow, validation, authorization, and persistence', async function (t) {
  const directory = await mkdtemp(path.join(path.dirname(fileURLToPath(import.meta.url)), '.tmp-'));
  let app;
  let origin;
  async function start() {
    app = await createApp({ dataDirectory: directory });
    await new Promise(function (resolve, reject) { app.once('error', reject); app.listen(0, '127.0.0.1', resolve); });
    origin = 'http://127.0.0.1:' + app.address().port;
  }
  async function stop() {
    if (app?.listening) {
      const closed = new Promise(function (resolve) { app.close(resolve); });
      app.closeAllConnections();
      await closed;
    }
  }
  t.after(async function () { await stop(); await rm(directory, { recursive: true, force: true }); });
  await start();

  async function request(route, { method = 'GET', cookie, data, raw, externalOrigin } = {}) {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    if (method !== 'GET') {
      headers.Origin = externalOrigin || origin;
      headers['Content-Type'] = 'application/json';
    }
    return fetch(origin + route, { method, headers, redirect: 'manual', body: raw ?? (data === undefined ? undefined : JSON.stringify(data)) });
  }
  const account = { name: 'Student One', email: 'one@example.test', password: 'a-test-password-123' };
  let firstCookie;
  let secondCookie;
  let contact;
  const fields = { name: 'Maya 陈', organization: 'Campus Club', email: 'maya@example.test', metAt: 'Career fair', notes: '<script>alert(1)</script>', stage: 'New', nextActionDate: '2026-11-12' };

  await t.test('public pages load; private routes and source/data files are protected', async function () {
    for (const route of ['/', '/register.html', '/login.html', '/css/styles.css', '/js/auth.js']) assert.equal((await request(route)).status, 200);
    assert.equal((await request('/api/contacts')).status, 401);
    const dashboard = await request('/dashboard.html');
    assert.equal(dashboard.status, 303);
    assert.equal(dashboard.headers.get('location'), '/login.html');
    for (const route of ['/data/campusloop.json', '/server.js', '/.git/config', '/lib/auth.js']) assert.equal((await request(route)).status, 404);
  });
  await t.test('invalid/missing inputs, malformed JSON, and cross-origin forms are rejected', async function () {
    for (const data of [{}, { ...account, password: 'short' }, { ...account, email: 'bad' }, null, []]) {
      assert.equal((await request('/api/register', { method: 'POST', data })).status, 400);
    }
    assert.equal((await request('/api/register', { method: 'POST', raw: '{bad' })).status, 400);
    assert.equal((await request('/api/register', { method: 'POST', data: account, externalOrigin: 'https://other.example' })).status, 403);
    assert.equal((await request('/api/register', { method: 'POST', raw: 'x'.repeat(17000) })).status, 413);
  });
  await t.test('registration issues an HttpOnly session; passwords are salted hashes', async function () {
    const response = await request('/api/register', { method: 'POST', data: account });
    assert.equal(response.status, 201);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/); assert.match(cookie, /SameSite=Strict/);
    firstCookie = cookie.split(';')[0];
    const stored = JSON.parse(await readFile(path.join(directory, 'campusloop.json'), 'utf8'));
    assert.notEqual(stored.users[0].password.hash, account.password);
    assert.equal(stored.users[0].password.hash.length, 128);
    assert.equal(stored.users[0].password.salt.length, 32);
    assert.ok(!JSON.stringify(stored).includes(account.password));
    assert.equal((await request('/dashboard.html', { cookie: firstCookie })).status, 200);
    const me = await (await request('/api/me', { cookie: firstCookie })).json();
    assert.equal(me.name, account.name); assert.equal(me.password, undefined);
    assert.equal((await request('/api/register', { method: 'POST', data: { ...account, email: 'ONE@example.test' } })).status, 409);
  });
  await t.test('contacts are validated and server-owned fields cannot be supplied by clients', async function () {
    for (const data of [{}, { ...fields, stage: 'Invalid' }, { ...fields, nextActionDate: '2026-02-30' }, { ...fields, notes: 'x'.repeat(2001) }]) {
      assert.equal((await request('/api/contacts', { method: 'POST', cookie: firstCookie, data })).status, 400);
    }
    const response = await request('/api/contacts', { method: 'POST', cookie: firstCookie, data: { ...fields, userId: 'attacker', id: 'fake-id' } });
    assert.equal(response.status, 201);
    contact = await response.json();
    assert.notEqual(contact.userId, 'attacker'); assert.notEqual(contact.id, 'fake-id');
    assert.equal(contact.name, fields.name); assert.equal(contact.notes, fields.notes);
  });
  await t.test('a second account cannot list, modify, or delete the first account contacts', async function () {
    const response = await request('/api/register', { method: 'POST', data: { ...account, email: 'two@example.test' } });
    secondCookie = response.headers.get('set-cookie').split(';')[0];
    assert.deepEqual(await (await request('/api/contacts', { cookie: secondCookie })).json(), []);
    for (const method of ['PUT', 'DELETE']) assert.equal((await request('/api/contacts/' + contact.id, { method, cookie: secondCookie, data: fields })).status, 404);
    const responseOwn = await request('/api/contacts/' + contact.id, { method: 'PUT', cookie: firstCookie, data: { ...fields, stage: 'Replied' } });
    assert.equal(responseOwn.status, 200); assert.equal((await responseOwn.json()).stage, 'Replied');
  });
  await t.test('concurrent saves do not lose contacts', async function () {
    const results = await Promise.all(Array.from({ length: 5 }, function (_, index) {
      return request('/api/contacts', { method: 'POST', cookie: secondCookie, data: { ...fields, name: 'Contact ' + index } });
    }));
    for (const result of results) assert.equal(result.status, 201);
    assert.equal((await (await request('/api/contacts', { cookie: secondCookie })).json()).length, 5);
  });
  await t.test('logout invalidates the old token and login rotates sessions', async function () {
    assert.equal((await request('/api/logout', { method: 'POST', cookie: firstCookie })).status, 200);
    assert.equal((await request('/api/me', { cookie: firstCookie })).status, 401);
    assert.equal((await request('/api/login', { method: 'POST', data: { ...account, password: 'wrong-password' } })).status, 401);
    assert.equal((await request('/api/login', { method: 'POST', data: { ...account, email: 'missing@example.test' } })).status, 401);
    const response = await request('/api/login', { method: 'POST', data: account });
    assert.equal(response.status, 200);
    const nextCookie = response.headers.get('set-cookie').split(';')[0];
    assert.notEqual(nextCookie, firstCookie); firstCookie = nextCookie;
  });
  await t.test('accounts and contacts survive restart; sessions do not; owner can delete', async function () {
    await stop(); await start();
    assert.equal((await request('/api/me', { cookie: firstCookie })).status, 401);
    const login = await request('/api/login', { method: 'POST', data: account });
    firstCookie = login.headers.get('set-cookie').split(';')[0];
    const saved = await (await request('/api/contacts', { cookie: firstCookie })).json();
    assert.equal(saved.length, 1); assert.equal(saved[0].stage, 'Replied');
    assert.equal((await request('/api/contacts/' + contact.id, { method: 'DELETE', cookie: firstCookie })).status, 200);
    assert.deepEqual(await (await request('/api/contacts', { cookie: firstCookie })).json(), []);
  });
});
