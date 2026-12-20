import {
  BlobReader,
  BlobWriter,
  ZipReader,
  type Reader,
  type FileEntry,
} from '@zip.js/zip.js/lib/zip-core-native.js';

const types = new Map(
  Object.entries({
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    jfif: 'image/jpeg',
    png: 'image/png',
    apng: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    avif: 'image/avif',
    bmp: 'image/bmp',
  }),
);

const extension = (path: string) => path.split('.').pop()!.toLowerCase();
const elements = (node: Document, tag: string) => Array.from(node.getElementsByTagNameNS('*', tag));

// Resolve inside the ZIP only. Never navigate to, embed or fetch a document from a book.
export function localPath(parent: string, href: string) {
  let path = href.trim().split(/[?#]/)[0];
  try {
    path = decodeURIComponent(path);
  } catch {
    /* Some publishers leave a literal % in the name. */
  }
  path = path.replaceAll('\\', '/');
  if (!path || /^(?:[a-z][\w+.-]*:|\/\/)|\0/i.test(path)) return '';
  const parts = path.startsWith('/') ? [] : parent.split('/').slice(0, -1);
  for (const part of path.split('/')) {
    if (part === '..') {
      if (!parts.length) return '';
      parts.pop();
    } else if (part && part !== '.') parts.push(part);
  }
  return parts.join('/').normalize();
}

function xml(text: string) {
  if (/<!ENTITY\b/i.test(text)) throw Error('invalid');
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (elements(doc, 'parsererror').length) throw Error('invalid');
  return doc;
}

export async function openArchive(blob: Blob | Reader<string>) {
  // BlobReader requests byte ranges. No full-file arrayBuffer, even when reopening a large volume.
  const reader = new ZipReader<unknown>(blob instanceof Blob ? new BlobReader(blob) : blob, {
    useWebWorkers: false,
    checkCrc32: true,
  });
  const entries = new Map<string, FileEntry>();
  const folded = new Map<string, string>();
  for await (const entry of reader.getEntriesGenerator()) {
    if (entry.directory) continue;
    if (entries.size >= 30000) throw Error('limit');
    const path = entry.filename.replaceAll('\\', '/').replace(/^\.\//, '').normalize();
    entries.set(path, entry);
    folded.set(path.toLowerCase(), path);
  }
  await reader.close();
  const resolve = (parent: string, href: string) => {
    const path = localPath(parent, href);
    return entries.has(path) ? path : folded.get(path.toLowerCase()) || '';
  };
  async function read(path: string, type: string, limit: number) {
    const entry = entries.get(path);
    if (!entry) throw Error('invalid');
    if (entry.encrypted) throw Error('encrypted');
    if (entry.uncompressedSize > limit) throw Error('limit');
    return entry.getData(new BlobWriter(type));
  }
  const image = (path: string) =>
    read(path, types.get(extension(path)) || 'application/octet-stream', 48 * 1024 ** 2);
  async function document(path: string) {
    const text = await (await read(path, 'application/xml', 4 * 1024 ** 2)).text();
    try {
      return xml(text);
    } catch {
      // Older HTML exports sometimes omit closing slashes and contain HTML-only entities.
      if (!/\.x?html?$/i.test(path)) throw Error('invalid');
      return xml(
        text
          .replace(/&nbsp;/gi, ' ')
          .replace(/<(img|br|meta|link|hr)\b([^>]*?)>/gi, (tag) =>
            tag.endsWith('/>') ? tag : tag.slice(0, -1) + '/>',
          ),
      );
    }
  }
  return { image, document, resolve };
}

export type Archive = Awaited<ReturnType<typeof openArchive>>;

export async function indexEpub(file: Blob, signal?: AbortSignal) {
  const archive = await openArchive(file);
  const { document, resolve } = archive;
  const container = await document(resolve('', 'META-INF/container.xml'));
  const opfPath = resolve('', elements(container, 'rootfile')[0]?.getAttribute('full-path') || '');
  const opf = await document(opfPath);
  const manifest = new Map<string, string>();
  const raster = new Set<string>();
  let cover = '';
  const coverId = elements(opf, 'meta')
    .find((el) => el.getAttribute('name') === 'cover')
    ?.getAttribute('content');
  for (const item of elements(opf, 'item')) {
    const id = item.getAttribute('id');
    const path = resolve(opfPath, item.getAttribute('href') || '');
    if (!id || !path) continue;
    manifest.set(id, path);
    if (/^image\/(jpeg|png|webp|gif|bmp|avif)$/i.test(item.getAttribute('media-type') || '')) raster.add(path);
    if (id === coverId || item.getAttribute('properties')?.split(/\s+/).includes('cover-image')) cover = path;
  }
  const pages: string[] = [];
  const isImage = (path: string) => raster.has(path) || types.has(extension(path));
  const spine = elements(opf, 'itemref');
  if (spine.length > 10000) throw Error('limit');
  for (const ref of spine) {
    signal?.throwIfAborted();
    const path = manifest.get(ref.getAttribute('idref') || '');
    if (!path) continue;
    if (isImage(path)) pages.push(path);
    else {
      const doc = await document(path);
      for (const el of elements(doc, '*')) {
        const name = el.localName.toLowerCase();
        if (name !== 'img' && name !== 'image') continue;
        const src = el.getAttribute('src') || el.getAttribute('href') || el.getAttribute('xlink:href');
        const image = src && resolve(path, src);
        if (image && isImage(image)) pages.push(image);
      }
    }
    if (pages.length > 10000) throw Error('limit');
  }
  if (!pages.length) throw Error('no-images');
  // Only an explicit spine reference makes a cover a page. A separate thumbnail stays off the page list.
  if (!isImage(cover)) cover = pages[0];
  const direction = elements(opf, 'spine')[0]?.getAttribute('page-progression-direction');
  return { archive, pages, cover, rtl: direction === 'rtl' };
}
