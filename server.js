import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { openStore } from './lib/store.js';
import { createSessions, hashPassword, verifyPassword } from './lib/auth.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const stages = ['New', 'Contacted', 'Replied', 'Follow-up Due', 'Closed'];
const publicFiles = {
  '/': 'index.html', '/index.html': 'index.html',
  '/login.html': 'login.html', '/register.html': 'register.html',
  '/dashboard.html': 'dashboard.html',
  '/css/styles.css': 'css/styles.css', '/js/preview.js': 'js/preview.js',
  '/js/auth.js': 'js/auth.js', '/js/api.js': 'js/api.js', '/js/dashboard.js': 'js/dashboard.js'
};
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };

function fail(status, message) { return Object.assign(new Error(message), { status }); }
function json(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
}
function textField(value, label, max, required = true) {
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) {
    throw fail(400, label + (required ? ' is required and must be at most ' : ' must be at most ') + max + ' characters.');
  }
  return value.trim();
}
function credentials(body, registration) {
  const email = textField(body.email, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw fail(400, 'Enter a valid email address.');
  if (typeof body.password !== 'string' || body.password.length < 10 || body.password.length > 128) {
    throw fail(400, 'Password must contain 10 to 128 characters.');
  }
  return { email, password: body.password, ...(registration ? { name: textField(body.name, 'Name', 80) } : {}) };
}
function contactFields(body) {
  const contact = {
    name: textField(body.name, 'Contact name', 80),
    organization: textField(body.organization, 'Organization', 100, false),
    email: textField(body.email, 'Contact email', 254, false),
    metAt: textField(body.metAt, 'Where you met', 150, false),
    notes: textField(body.notes, 'Notes', 2000, false),
    stage: body.stage,
    nextActionDate: textField(body.nextActionDate, 'Follow-up date', 10, false)
  };
  if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) throw fail(400, 'Enter a valid contact email.');
  if (!stages.includes(contact.stage)) throw fail(400, 'Choose a valid relationship stage.');
  const date = contact.nextActionDate;
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))
    || new Date(date).toISOString().slice(0, 10) !== date)) throw fail(400, 'Enter a valid follow-up date.');
  return contact;
}
async function readBody(request) {
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw fail(415, 'Send form data as JSON.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16384) throw fail(413, 'Form data is too large.');
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw fail(400, 'Invalid JSON data.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw fail(400, 'Expected a form object.');
  return body;
}

export async function createApp({ dataDirectory = path.join(root, 'data'), secureCookies = false, allowedOrigin } = {}) {
  const store = await openStore(dataDirectory);
  const sessions = createSessions(secureCookies);
  const attempts = new Map();
  // Use a dummy hash too, so unknown emails still perform the password calculation.
  const dummyPassword = await hashPassword(randomUUID());

  function checkAttempts(request) {
    const now = Date.now();
    for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
    const address = request.socket.remoteAddress;
    const entry = attempts.get(address) || { count: 0, until: now + 15 * 60 * 1000 };
    entry.count++;
    attempts.set(address, entry);
    if (entry.count > 30) throw fail(429, 'Too many sign-in attempts. Try again in 15 minutes.');
  }

  return http.createServer(async function (request, response) {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'same-origin');
    response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    try {
      const pathname = new URL(request.url, 'http://localhost').pathname;
      const session = sessions.get(request);
      const user = session ? store.read().users.find(function (item) { return item.id === session.userId; }) : null;

      if (!pathname.startsWith('/api/')) {
        if (!['GET', 'HEAD'].includes(request.method)) throw fail(405, 'Method not allowed.');
        const file = publicFiles[pathname];
        if (!file) throw fail(404, 'Page not found.');
        if (pathname === '/dashboard.html' && !user) {
          response.writeHead(303, { Location: '/login.html' }); response.end(); return;
        }
        const content = await readFile(path.join(root, file));
        response.writeHead(200, { 'Content-Type': types[path.extname(file)] + '; charset=utf-8' });
        response.end(request.method === 'HEAD' ? undefined : content);
        return;
      }

      // All mutations require JSON and our own origin. Cross-site forms cannot submit them.
      if (!['GET', 'HEAD'].includes(request.method)) {
        const expected = allowedOrigin || 'http://' + request.headers.host;
        if (request.headers.origin !== expected) throw fail(403, 'Request must come from CampusLoop. Refresh the page and try again.');
      }

      if (pathname === '/api/register' && request.method === 'POST') {
        checkAttempts(request);
        const input = credentials(await readBody(request), true);
        const password = await hashPassword(input.password);
        const newUser = { id: randomUUID(), name: input.name, email: input.email, password };
        await store.update(function (data) {
          if (data.users.some(function (item) { return item.email === input.email; })) throw fail(409, 'An account with this email already exists.');
          data.users.push(newUser);
        });
        sessions.start(response, newUser.id, session);
        json(response, 201, { message: 'Account created.' }); return;
      }
      if (pathname === '/api/login' && request.method === 'POST') {
        checkAttempts(request);
        const input = credentials(await readBody(request), false);
        const found = store.read().users.find(function (item) { return item.email === input.email; });
        const valid = await verifyPassword(input.password, found ? found.password : dummyPassword);
        if (!found || !valid) throw fail(401, 'Email or password is incorrect.');
        sessions.start(response, found.id, session);
        json(response, 200, { message: 'Signed in.' }); return;
      }

      if (!user) throw fail(401, 'Please log in to continue.');
      if (pathname === '/api/me' && request.method === 'GET') {
        json(response, 200, { id: user.id, name: user.name, email: user.email }); return;
      }
      if (pathname === '/api/logout' && request.method === 'POST') {
        sessions.end(response, session); json(response, 200, { message: 'Signed out.' }); return;
      }
      if (pathname === '/api/contacts' && request.method === 'GET') {
        json(response, 200, store.read().contacts.filter(function (item) { return item.userId === user.id; })); return;
      }
      if (pathname === '/api/contacts' && request.method === 'POST') {
        const fields = contactFields(await readBody(request));
        const contact = { ...fields, id: randomUUID(), userId: user.id };
        await store.update(function (data) { data.contacts.push(contact); });
        json(response, 201, contact); return;
      }
      const match = pathname.match(/^\/api\/contacts\/([a-f0-9-]{36})$/);
      if (match && ['PUT', 'DELETE'].includes(request.method)) {
        const fields = request.method === 'PUT' ? contactFields(await readBody(request)) : null;
        const result = await store.update(function (data) {
          // Check ownership on every update/delete; a guessed ID grants no access.
          const index = data.contacts.findIndex(function (item) { return item.id === match[1] && item.userId === user.id; });
          if (index === -1) throw fail(404, 'Contact not found.');
          if (fields) {
            data.contacts[index] = { ...data.contacts[index], ...fields };
            return data.contacts[index];
          }
          data.contacts.splice(index, 1);
          return { message: 'Contact deleted.' };
        });
        json(response, 200, result); return;
      }
      throw fail(404, 'Endpoint not found.');
    } catch (error) {
      if (!error.status) console.error('Request failed:', error.message);
      if (!response.headersSent && !response.destroyed) json(response, error.status || 500,
        { error: error.status ? error.message : 'Something went wrong. Please try again.' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT || 3000);
  const production = process.env.NODE_ENV === 'production';
  if (production && !process.env.APP_ORIGIN?.startsWith('https://')) {
    throw new Error('Production requires APP_ORIGIN with your HTTPS origin.');
  }
  const app = await createApp({ secureCookies: production, allowedOrigin: process.env.APP_ORIGIN });
  app.on('error', function (error) { console.error('Could not start CampusLoop:', error.message); process.exitCode = 1; });
  app.listen(port, '127.0.0.1', function () { console.log('CampusLoop: http://localhost:' + port); });
}
