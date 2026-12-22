import { MAX_FILE } from '../../src/lib/stash/limits.js';
export { MAX_FILE };
export const MAX_TEXT = 100 * 1024;
export const TTL = 7 * 24 * 60 * 60 * 1000;
const KEY = 'box.json';
const empty = () => ({ text: '', file: null, images: [], updatedAt: null, expiresAt: null });
const live = (state, now) => state.expiresAt && state.expiresAt <= now ? empty() : state.file ? { ...state, text: '', images: [] } : { ...state, images: state.images || [] };
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
async function read(bucket) {
  const object = await bucket.get(KEY);
  return { state: object ? await object.json() : empty(), etag: object?.httpEtag };
}
// Conditional writes enforce a single payload even when text and file requests race.
export async function change(bucket, update, now = Date.now()) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const { state, etag } = await read(bucket);
    const next = update(live(state, now));
    const active = next.text !== '' || next.file || next.images?.length;
    const result = { ...next, text: next.file ? '' : next.text, images: next.file ? [] : next.images || [], updatedAt: active ? now : null, expiresAt: active ? now + TTL : null };
    const written = await bucket.put(KEY, JSON.stringify(result), {
      onlyIf: new Headers(etag ? { 'If-Match': etag } : { 'If-None-Match': '*' }),
    });
    if (written) return result;
  }
  throw new HttpError(503, '暂时无法保存，请稍后重试');
}
async function bodyBytes(request, limit) {
  if (Number(request.headers.get('Content-Length')) > limit) throw new HttpError(413, '内容超过大小限制');
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = []; let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); throw new HttpError(413, '内容超过大小限制'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}
async function storeUpload(bucket, key, request) {
  const options = { httpMetadata: { contentType: 'application/octet-stream' } };
  // Browser uploads have a known length and can stream directly into R2.
  if (request.headers.has('Content-Length') || !request.body) {
    const length = Number(request.headers.get('Content-Length'));
    if (length > MAX_FILE) throw new HttpError(413, '内容超过大小限制');
    const stored = await bucket.put(key, request.body ?? new Uint8Array(), options);
    if (stored.size > MAX_FILE) {
      await bucket.delete(key);
      throw new HttpError(413, '内容超过大小限制');
    }
    return stored.size;
  }

  // Chunked requests have no known length. Buffer only one R2 part at a time.
  const upload = await bucket.createMultipartUpload(key, options);
  const reader = request.body.getReader();
  const parts = [], buffer = new Uint8Array(8 * 1024 * 1024);
  let size = 0, used = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_FILE) {
        await reader.cancel();
        throw new HttpError(413, '内容超过大小限制');
      }
      for (let offset = 0; offset < value.length;) {
        const count = Math.min(buffer.length - used, value.length - offset);
        buffer.set(value.subarray(offset, offset + count), used);
        used += count;
        offset += count;
        if (used === buffer.length) {
          parts.push(await upload.uploadPart(parts.length + 1, buffer));
          used = 0;
        }
      }
    }
    if (used || !parts.length) parts.push(await upload.uploadPart(parts.length + 1, buffer.subarray(0, used)));
    await upload.complete(parts);
    return size;
  } catch (error) {
    await upload.abort().catch(() => {});
    throw error;
  }
}
export async function cleanup(bucket, now = Date.now()) {
  const { state, etag } = await read(bucket);
  if (state.expiresAt && state.expiresAt <= now) {
    // Never delete the manifest: CAS against its generation prevents racing a save.
    await bucket.put(KEY, JSON.stringify(empty()), { onlyIf: new Headers({ 'If-Match': etag }) });
  }
  let cursor;
  do {
    const page = await bucket.list({ prefix: 'files/', limit: 100, ...(cursor ? { cursor } : {}) });
    // Fresh uploads have a grace period so in-flight commits cannot lose their file.
    const candidates = page.objects.filter(object => +object.uploaded < now - 24 * 60 * 60 * 1000);
    if (candidates.length) {
      const current = (await read(bucket)).state;
      const unused = candidates.filter(object => object.key !== current.file?.key && !current.images?.some(image => image.key === object.key)).map(object => object.key);
      if (unused.length) await bucket.delete(unused);
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}
export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      const route = url.pathname.replace(/^\/api\/stash/, '') || '/';
      const method = request.method;
      if (!['/', '/text', '/file', '/image'].includes(route)) return json({ error: '未找到' }, 404);
      if (method !== 'GET') {
        const origin = request.headers.get('Origin');
        if (origin && origin !== url.origin) return json({ error: '请从暂存箱页面操作' }, 403);
        if (env.WRITE_LIMIT && !(await env.WRITE_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' })).success) {
          return json({ error: '操作太频繁，请稍后重试' }, 429);
        }
      }
      if (method === 'GET' && route === '/') return json(live((await read(env.BOX)).state, Date.now()));
      if (method === 'PUT' && route === '/text') {
        const text = new TextDecoder().decode(await bodyBytes(request, MAX_TEXT));
        return json(await change(env.BOX, state => {
          if (state.file) throw new HttpError(409, '删除文件后才能输入文字');
          return { ...state, text };
        }));
      }
      if (method === 'PUT' && route === '/image') {
        const type = request.headers.get('Content-Type');
        if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/bmp', 'image/x-icon', 'image/svg+xml'].includes(type)) {
          throw new HttpError(415, '不支持的图片格式');
        }
        const id = crypto.randomUUID(), key = `files/${id}`;
        const size = await storeUpload(env.BOX, key, request);
        return json(await change(env.BOX, state => {
          if (!size) throw new HttpError(400, '图片为空');
          if (state.file) throw new HttpError(409, '删除文件后才能添加图片');
          if (state.images.length >= 20) throw new HttpError(413, '最多添加 20 张图片');
          return { ...state, images: [...state.images, { id, key, type, size }] };
        }));
      }
      if (method === 'DELETE' && route === '/image') {
        const id = url.searchParams.get('id');
        return json(await change(env.BOX, state => ({ ...state, images: state.images.filter(image => image.id !== id) })));
      }
      if (method === 'PUT' && route === '/file') {
        let name;
        try { name = decodeURIComponent(request.headers.get('X-File-Name') || '未命名文件'); }
        catch { throw new HttpError(400, '文件名无法识别'); }
        name = name.replace(/[\x00-\x1f\x7f/\\]/g, '_').slice(0, 240) || '未命名文件';
        const key = `files/${crypto.randomUUID()}`;
        const size = await storeUpload(env.BOX, key, request);
        // Uncommitted files are reclaimed by cleanup, including interrupted requests.
        return json(await change(env.BOX, state => ({ ...state, text: '', file: { key, name, size } })));
      }
      if (method === 'DELETE' && route === '/file') return json(await change(env.BOX, state => ({ ...state, file: null })));
      if (method === 'DELETE' && route === '/') return json(await change(env.BOX, empty));
      if (method === 'GET' && (route === '/file' || route === '/image')) {
        const state = live((await read(env.BOX)).state, Date.now());
        const item = route === '/image' ? state.images.find(image => image.id === url.searchParams.get('id')) : state.file;
        if (!item) return json({ error: '箱子里没有文件' }, 404);
        const file = await env.BOX.get(item.key);
        if (!file) return json({ error: '文件已不存在' }, 404);
        return new Response(file.body, { headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="download"; filename*=UTF-8''${encodeURIComponent(item.name || 'image').replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}`,
          'Content-Length': String(file.size), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "sandbox; default-src 'none'",
        } });
      }
      return json({ error: '不支持此操作' }, 405);
    } catch (error) {
      if (!error.status) console.error('Stash request failed', error.name);
      return json({ error: error.status ? error.message : '暂存箱连接失败，请稍后重试' }, error.status || 500);
    }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(cleanup(env.BOX)); },
};
