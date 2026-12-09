import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { passwordHash } from '../workers/blog/auth.mjs';
import { blogRequest } from '../workers/blog/worker.mjs';

test('remembered sessions survive cleanup, renew on visit and can be revoked', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../workers/blog/migrations/0001_blog.sql', import.meta.url), 'utf8'));
  const accessKey = 'test-only';
  const env = {
    BLOG_ACCESS_KEY_SALT: 'test',
    BLOG_ACCESS_KEY_HASH: await passwordHash(accessKey, 'test'),
    BLOG_DB: {
      prepare(sql) {
        const stmt = db.prepare(sql);
        return { bind: (...args) => ({ first: () => stmt.get(...args), run: () => stmt.run(...args) }) };
      },
      batch: (queries) => queries.map((query) => query.run()),
    },
  };
  function call(path, cookie = '', input) {
    const url = new URL('https://example.org/api/blog/' + path);
    return blogRequest(new Request(url, {
      method: path === 'session' ? 'GET' : 'POST',
      headers: { origin: url.origin, cookie, 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }), env, url);
  }
  const login = async (remember) => (await call('login', '', { accessKey, remember })).headers.get('set-cookie');
  const persistent = await login(true);
  assert.match(persistent, /Max-Age=34560000/);
  const cookie = persistent.split(';')[0];
  const temporary = await login(false);
  assert.doesNotMatch(temporary, /Max-Age/);
  const visit = await call('session', cookie);
  assert.equal(visit.headers.get('set-cookie'), persistent);
  assert.equal((await call('session', temporary.split(';')[0])).headers.has('set-cookie'), false);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE expires_at=0').get().n, 1);
  const logout = await call('logout', cookie);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await call('session', cookie)).status, 401);
  const next = (await login(true)).split(';')[0];
  env.BLOG_ACCESS_KEY_SALT = 'changed';
  assert.equal((await call('session', next)).status, 401);
});
