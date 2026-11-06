import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const deriveKey = promisify(scrypt);
const hashOptions = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const sessionSeconds = 8 * 60 * 60;

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await deriveKey(password, salt, 64, hashOptions);
  return { salt, hash: key.toString('hex') };
}

export async function verifyPassword(password, stored) {
  const key = await deriveKey(password, stored.salt, 64, hashOptions);
  const expected = Buffer.from(stored.hash, 'hex');
  return key.length === expected.length && timingSafeEqual(key, expected);
}

export function createSessions(secureCookies) {
  const sessions = new Map();
  function cookie(token, age) {
    return 'campusloop_session=' + token + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + age
      + (secureCookies ? '; Secure' : '');
  }
  return {
    get(request) {
      const cookies = (request.headers.cookie || '').split(';');
      const entry = cookies.find(function (item) { return item.trim().startsWith('campusloop_session='); });
      const token = entry ? entry.trim().slice('campusloop_session='.length) : '';
      const session = sessions.get(token);
      if (!session) return null;
      if (session.expires <= Date.now()) { sessions.delete(token); return null; }
      return { ...session, token };
    },
    start(response, userId, previous) {
      if (previous) sessions.delete(previous.token);
      // Expired sessions are removed as new users sign in.
      for (const [token, session] of sessions) {
        if (session.expires <= Date.now()) sessions.delete(token);
      }
      const token = randomBytes(32).toString('hex');
      sessions.set(token, { userId, expires: Date.now() + sessionSeconds * 1000 });
      response.setHeader('Set-Cookie', cookie(token, sessionSeconds));
    },
    end(response, session) {
      if (session) sessions.delete(session.token);
      response.setHeader('Set-Cookie', cookie('', 0));
    }
  };
}
