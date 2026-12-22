import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { TTL, MAX_FILE, cleanup, change } from '../workers/stash/index.js';
class Bucket {
  objects = new Map();
  version = 0;
  async get(key) {
    const value = this.objects.get(key);
    return value ? { ...value, json: async () => JSON.parse(value.data), body: value.data } : null;
  }
  async put(key, data, options = {}) {
    if (data instanceof ReadableStream) data = new Uint8Array(await new Response(data).arrayBuffer());
    const old = this.objects.get(key), condition = options.onlyIf;
    if (condition?.get('If-Match') && old?.httpEtag !== condition.get('If-Match')) return null;
    if (condition?.get('If-None-Match') === '*' && old) return null;
    const value = { key, data, size: typeof data === 'string' ? Buffer.byteLength(data) : data.byteLength, httpEtag: `"${++this.version}"`, uploaded: new Date() };
    this.objects.set(key, value); return value;
  }
  async createMultipartUpload(key) {
    const chunks = [];
    return {
      uploadPart: async (partNumber, bytes) => {
        chunks.push(Buffer.from(bytes));
        return { partNumber };
      },
      complete: async () => this.put(key, Buffer.concat(chunks)),
      abort: async () => { chunks.length = 0; },
    };
  }
  async delete(keys) { for (const key of Array.isArray(keys) ? keys : [keys]) this.objects.delete(key); }
  async list({ prefix }) { return { objects: [...this.objects.values()].filter(o => o.key.startsWith(prefix)), truncated: false }; }
}
const call = (bucket, path = '', options) => worker.fetch(new Request('https://www.xuweinan.com/api/stash' + path, options), { BOX: bucket });
test('file replaces text and blocks editing until removed; downloads do not extend expiry', async () => {
  const b = new Bucket();
  assert.equal((await (await call(b)).json()).expiresAt, null);
  const saved = await (await call(b, '/text', { method: 'PUT', body: '你好 <script>alert(1)</script>' })).json();
  assert.equal(saved.expiresAt - saved.updatedAt, TTL);
  const bytes = new Uint8Array([0, 255, 12]);
  const uploaded = await (await call(b, '/file', { method: 'PUT', headers: { 'X-File-Name': encodeURIComponent('测试.html') }, body: bytes })).json();
  assert.equal(uploaded.text, '');
  assert.equal((await call(b, '/text', { method: 'PUT', body: 'blocked' })).status, 409);
  assert.equal(uploaded.file.size, 3);
  const downloaded = await call(b, '/file');
  assert.deepEqual(new Uint8Array(await downloaded.arrayBuffer()), bytes);
  assert.match(downloaded.headers.get('Content-Disposition'), /^attachment;/);
  assert.equal((await (await call(b)).json()).expiresAt, uploaded.expiresAt);
  const replacement = await (await call(b, '/file', { method: 'PUT', body: 'new' })).json();
  assert.notEqual(replacement.file.key, uploaded.file.key);
  const empty = await (await call(b, '/file', { method: 'DELETE' })).json();
  assert.equal(empty.text, ''); assert.equal(empty.expiresAt, null);
  assert.equal((await call(b, '/text', { method: 'PUT', body: 'new text' })).status, 200);
});
test('enforces actual bytes even without Content-Length; accepts exactly 100 MiB', async () => {
  assert.equal(MAX_FILE, 100 * 1024 * 1024);
  const b = new Bucket();
  assert.equal((await call(b, '/file', { method: 'PUT', body: new Uint8Array(MAX_FILE) })).status, 200);
  const state = await (await call(b)).json();
  assert.equal((await call(b, '/file', { method: 'PUT', body: new Uint8Array(MAX_FILE + 1) })).status, 413);
  assert.equal((await (await call(b)).json()).file.key, state.file.key);
  assert.equal((await call(b, '/text', { method: 'PUT', body: '中'.repeat(40000) })).status, 413);
});
test('image uploads enforce the same 100 MiB limit with Content-Length', async () => {
  const b = new Bucket();
  const send = size => call(b, '/image', {
    method: 'PUT', headers: { 'Content-Type': 'image/png', 'Content-Length': String(size) },
    body: new Uint8Array(Math.min(size, MAX_FILE)),
  });
  assert.equal((await send(MAX_FILE)).status, 200);
  assert.equal((await send(MAX_FILE + 1)).status, 413);
  assert.deepEqual((await (await call(b)).json()).images.map(image => image.size), [MAX_FILE]);
});
test('expired contents cannot be read before cleanup runs; edits reset whole-box TTL', async () => {
  const b = new Bucket();
  await change(b, () => ({ text: 'old', file: null }), Date.now() - TTL - 1);
  assert.equal((await (await call(b)).json()).text, '');
  assert.equal((await call(b, '/file')).status, 404);
  await cleanup(b);
  assert.equal((await b.get('box.json')).data.includes('old'), false);
  const current = await change(b, () => ({ text: 'new', file: null }), 1000);
  const edited = await change(b, state => ({ ...state, text: 'edited' }), 2000);
  assert.equal(edited.expiresAt, 2000 + TTL);
  assert.deepEqual(edited.file, current.file);
});
test('concurrent text and file changes retain only file; stale cleanup cannot erase an edit', async () => {
  const b = new Bucket();
  await Promise.all([change(b, s => ({ ...s, text: 'hello' })), change(b, s => ({ ...s, file: { key: 'files/a' } }))]);
  const state = (await b.get('box.json')); assert.equal((await state.json()).text, ''); assert.equal((await state.json()).file.key, 'files/a');
  await change(b, () => ({ text: 'expired', file: null }), Date.now() - TTL - 100);
  const originalPut = b.put.bind(b); let raced = false;
  b.put = async (key, data, options) => {
    if (key === 'box.json' && JSON.parse(data).expiresAt === null && !raced) {
      raced = true;
      await change(b, s => ({ ...s, text: 'fresh' }));
    }
    return originalPut(key, data, options);
  };
  await cleanup(b);
  assert.equal((await (await call(b)).json()).text, 'fresh');
});
test('cleanup deletes old orphan files, preserves current files and recent in-flight uploads', async () => {
  const b = new Bucket();
  for (const name of ['current', 'orphan', 'pending']) await b.put('files/' + name, 'x');
  for (const name of ['current', 'orphan']) b.objects.get('files/' + name).uploaded = new Date(Date.now() - 2 * 86400000);
  await change(b, () => ({ text: '', file: { key: 'files/current' } }));
  await cleanup(b);
  assert.ok(await b.get('files/current')); assert.ok(await b.get('files/pending')); assert.equal(await b.get('files/orphan'), null);
  await call(b, '', { method: 'DELETE' });
  assert.equal((await (await call(b)).json()).expiresAt, null);
});

test('failed oversized upload preserves text and expiry', async () => {
  const b = new Bucket();
  const saved = await (await call(b, '/text', { method: 'PUT', body: 'keep me' })).json();
  assert.equal((await call(b, '/file', { method: 'PUT', body: new Uint8Array(MAX_FILE + 1) })).status, 413);
  assert.deepEqual(await (await call(b)).json(), saved);
});
test('legacy mixed contents never restore old text after file deletion', async () => {
  const b = new Bucket();
  await b.put('box.json', JSON.stringify({ text: 'legacy', file: { key: 'files/a' }, updatedAt: Date.now(), expiresAt: Date.now() + TTL }));
  assert.equal((await (await call(b)).json()).text, '');
  const state = await (await call(b, '/file', { method: 'DELETE' })).json();
  assert.equal(state.text, ''); assert.equal(state.expiresAt, null);
});

test('empty and one-byte files upload and download without a minimum size', async () => {
  for (const bytes of [new Uint8Array(), new Uint8Array([42])]) {
    const b = new Bucket();
    const response = await call(b, '/file', { method: 'PUT', body: bytes });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).file.size, bytes.length);
    assert.deepEqual(new Uint8Array(await (await call(b, '/file')).arrayBuffer()), bytes);
  }
});

test('images coexist with text, survive text saves, and can be individually removed', async () => {
  const b = new Bucket();
  await call(b, '/text', { method: 'PUT', body: 'keep text' });
  const bytes = new Uint8Array([137, 80, 78, 71]);
  const add = () => call(b, '/image', { method: 'PUT', body: bytes, headers: { 'Content-Type': 'image/png' } });
  await Promise.all([add(), add()]);
  const state = await (await call(b)).json();
  assert.equal(state.text, 'keep text'); assert.equal(state.file, null); assert.equal(state.images.length, 2);
  await call(b, '/text', { method: 'PUT', body: '' });
  const saved = await (await call(b)).json();
  assert.equal(saved.images.length, 2); assert.ok(saved.expiresAt);
  const image = await call(b, '/image?id=' + state.images[0].id);
  assert.deepEqual(new Uint8Array(await image.arrayBuffer()), bytes);
  assert.match(image.headers.get('Content-Disposition'), /^attachment/);
  const removed = await (await call(b, '/image?id=' + state.images[0].id, { method: 'DELETE' })).json();
  assert.equal(removed.images.length, 1);
  assert.equal((await call(b, '/image?id=' + state.images[0].id)).status, 404);
  await call(b, '/image?id=' + state.images[1].id, { method: 'DELETE' });
  assert.equal((await (await call(b)).json()).expiresAt, null);
});

test('image limits and file replacement preserve exclusive payload semantics', async () => {
  const b = new Bucket();
  const put = body => call(b, '/image', { method: 'PUT', body, headers: { 'Content-Type': 'image/png' } });
  assert.equal((await put(new Uint8Array(MAX_FILE + 1))).status, 413);
  assert.equal((await put('')).status, 400);
  assert.equal((await call(b, '/image', { method: 'PUT', body: 'html' })).status, 415);
  for (let i = 0; i < 20; i++) assert.equal((await put('image')).status, 200);
  assert.equal((await put('image')).status, 413);
  const state = await (await call(b)).json();
  for (const image of state.images) b.objects.get(image.key).uploaded = new Date(Date.now() - 2 * 86400000);
  await cleanup(b);
  assert.ok(await b.get(state.images[0].key));
  await call(b, '/file', { method: 'PUT', body: 'file' });
  assert.deepEqual((await (await call(b)).json()).images, []);
  assert.equal((await put('image')).status, 409);
  assert.equal((await call(b, '/image?id=' + state.images[0].id)).status, 404);
  await cleanup(b);
  assert.equal(await b.get(state.images[0].key), null);
});

test('expired images cannot be read and are reclaimed', async () => {
  const b = new Bucket();
  await b.put('files/old-image', 'image');
  b.objects.get('files/old-image').uploaded = new Date(Date.now() - TTL - 1);
  await change(b, () => ({ text: '', file: null, images: [{ id: 'old', key: 'files/old-image' }] }), Date.now() - TTL - 1);
  assert.equal((await call(b, '/image?id=old')).status, 404);
  await cleanup(b);
  assert.equal(await b.get('files/old-image'), null);
});
