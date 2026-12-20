import { indexEpub, openArchive } from './epub.ts';
import * as db from './db.ts';
import { localId, type Book, type Series } from './core.ts';

export async function thumbnail(blob: Blob, width = 384) {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  const canvas = document.createElement('canvas');
  try {
    image.src = url;
    await image.decode();
    const scale = Math.min(1, width / image.naturalWidth, (2 * width) / image.naturalHeight);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('image');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((result) => (result ? resolve(result) : reject(Error('image'))), 'image/jpeg', 0.84),
    );
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}

export async function importBook(
  file: File,
  series: string | null,
  create: Series | undefined,
  signal: AbortSignal,
  progress: (fraction: number) => void,
) {
  if (!/\.epub$/i.test(file.name)) throw Error('invalid');
  const { archive, pages, cover, rtl } = await indexEpub(file, signal);
  const makeCover = async (path: string) => thumbnail(await archive.image(path));
  let art: Blob;
  try {
    art = await makeCover(cover);
  } catch (err) {
    if (cover === pages[0]) throw err;
    art = await makeCover(pages[0]);
  }
  const book = {
    id: localId(),
    name: file.name.slice(0, -5).trim() || file.name,
    cover: art,
    count: pages.length,
    size: file.size,
    rtl,
    created: Date.now(),
    lastRead: 0,
    page: 0,
    series,
  };
  signal.throwIfAborted();
  await db.addBook(book, { file, pages }, create, signal, progress);
}

export async function openVolume(id: string) {
  const source = await db.source(id);
  if (!source) throw Error('missing');
  const { file, pages } = source;
  const archive = await openArchive(file);
  // A tiny working set shared by adjacent pages, the preview strip and cover selection.
  const cache = new Map<number, Promise<Blob>>();
  function page(index: number) {
    let task = cache.get(index);
    if (task) cache.delete(index);
    else {
      task = archive.image(pages[index]);
      task.catch(() => cache.delete(index));
    }
    cache.set(index, task);
    if (cache.size > 6) cache.delete(cache.keys().next().value!);
    return task;
  }
  // Serialize thumbnail decoding so a fast scrub does not allocate a canvas per page.
  let queue = Promise.resolve();
  function preview(index: number, signal: AbortSignal) {
    const next = queue.then(async () => {
      signal.throwIfAborted();
      const existing = await db.preview(id, index).catch(() => undefined);
      if (existing) return existing;
      signal.throwIfAborted();
      const blob = await page(index);
      signal.throwIfAborted();
      const small = await thumbnail(blob, 108);
      if (!signal.aborted) void db.cachePreview(id, index, small).catch(() => {});
      return small;
    });
    queue = next.then(
      () => {},
      () => {},
    );
    return next;
  }
  return { page, preview };
}
export type Volume = Awaited<ReturnType<typeof openVolume>>;

// Serialize shelf previews: several recently read volumes may be hundreds of MB each.
let records = Promise.resolve();
export function recordImage(book: Book, signal: AbortSignal) {
  const task = records.then(async () => {
    signal.throwIfAborted();
    const cached = await db.preview(book.id, book.page, true);
    if (cached) return cached;
    signal.throwIfAborted();
    const volume = await openVolume(book.id);
    signal.throwIfAborted();
    const image = await thumbnail(await volume.page(book.page));
    if (!signal.aborted) void db.cachePreview(book.id, book.page, image, true).catch(() => {});
    return image;
  });
  records = task.then(
    () => {},
    () => {},
  );
  return task;
}
