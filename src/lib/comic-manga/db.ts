import { Reader } from '@zip.js/zip.js/lib/zip-core-native.js';
import { localId, type Book, type Library, type Series } from './core.ts';

export type Source = { file: Blob; pages: string[] };
type Store = 'blocks' | 'books' | 'series' | 'sources' | 'previews';
let connection: Promise<IDBDatabase> | undefined;

function database() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('comic-manga', 2);
    request.onupgradeneeded = (event) => {
      // The previous shelf allowed books with no series. Migrate only the metadata,
      // in the same versionchange transaction; leave archives and progress intact.
      if (event.oldVersion === 1) {
        const tx = request.transaction!;
        const cursor = tx.objectStore('books').openCursor();
        cursor.onsuccess = () => {
          const row = cursor.result;
          if (!row) return;
          if (!row.value.series) row.update({ ...row.value, series: createSolo(tx, row.value) });
          row.continue();
        };
        return;
      }
      const db = request.result;
      db.createObjectStore('books', { keyPath: 'id' }).createIndex('series', 'series');
      db.createObjectStore('series', { keyPath: 'id' });
      db.createObjectStore('sources').createIndex('pending', 'pending');
      db.createObjectStore('blocks');
      db.createObjectStore('previews').createIndex('created', 'created');
    };
    request.onerror = () => {
      connection = undefined;
      reject(request.error);
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        connection = undefined;
      };
      db.onclose = () => {
        connection = undefined;
      };
      resolve(db);
    };
  }));
}

async function read<T>(name: Store, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const request = action(db.transaction(name).objectStore(name));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Resolve only after commit. A quota failure must never leave a cover without a book.
async function write(stores: Store[], action: (tx: IDBTransaction) => void) {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? Error('missing'));
    try {
      action(tx);
    } catch (err) {
      tx.abort();
      reject(err);
    }
  });
}

export async function library(): Promise<Library> {
  const [books, series] = await Promise.all([
    read('books', (store) => store.getAll()),
    read('series', (store) => store.getAll()),
  ]);
  for (const row of [...books, ...series]) {
    if (row.cover) row.cover = jpeg(row.cover);
  }
  return { books, series };
}

// WebKit can reject Blob values in IndexedDB. Store byte buffers, including for
// small JPEGs, and keep just a couple of blocks in memory while turning pages.
const blockSize = 2 * 1024 ** 2;
const range = (id: string) => IDBKeyRange.bound([id, 0], [id, Infinity]);
const jpeg = (bytes: ArrayBuffer) => new Blob([bytes], { type: 'image/jpeg' });

class BlockReader extends Reader<string> {
  id: string;
  blocks = new Map<number, Promise<ArrayBuffer>>();
  constructor(id: string, size: number) {
    super(id);
    this.id = id;
    this.size = size;
  }
  async readUint8Array(offset: number, length: number) {
    const bytes = new Uint8Array(Math.max(0, Math.min(this.size - offset, length)));
    for (let pos = 0; pos < bytes.length;) {
      const i = Math.floor((offset + pos) / blockSize);
      let block = this.blocks.get(i);
      if (!block) {
        block = read('blocks', (store) => store.get([this.id, i]));
        this.blocks.set(i, block);
        if (this.blocks.size > 3) this.blocks.delete(this.blocks.keys().next().value!);
      }
      const buffer = await block;
      const start = (offset + pos) % blockSize;
      const n = Math.min(bytes.length - pos, buffer.byteLength - start);
      if (n <= 0) throw Error('incomplete');
      bytes.set(new Uint8Array(buffer, start, n), pos);
      pos += n;
    }
    return bytes;
  }
}

export async function source(id: string) {
  const row = await read('sources', (store) => store.get(id));
  if (!row || row.pending) return undefined;
  return { file: new BlockReader(id, row.size), pages: row.pages as string[] };
}

function discard(tx: IDBTransaction, id: string) {
  tx.objectStore('sources').delete(id);
  tx.objectStore('blocks').delete(range(id));
}

// Recover unfinished imports after a tab was killed. A live import refreshes its
// lease with every block and can only publish a complete book.
export function recover() {
  return write(['sources', 'blocks'], (tx) => {
    const request = tx
      .objectStore('sources')
      .index('pending')
      .getAllKeys(IDBKeyRange.upperBound(Date.now() - 3600000));
    request.onsuccess = () => request.result.forEach((id) => discard(tx, String(id)));
  });
}

function createSolo(tx: IDBTransaction, book: Pick<Book, 'name' | 'created'>) {
  const id = localId();
  tx.objectStore('series').add({ id, name: book.name, created: book.created, solo: true });
  return id;
}

export async function addBook(
  book: Omit<Book, 'series'> & { series: string | null },
  content: Source,
  create?: Series,
  signal?: AbortSignal,
  progress?: (fraction: number) => void,
) {
  const { id } = book;
  const { file, pages } = content;
  const cover = await book.cover.arrayBuffer();
  await write(['sources'], (tx) => tx.objectStore('sources').add({ pending: Date.now() }, id));
  try {
    for (let start = 0; start < file.size; start += blockSize) {
      signal?.throwIfAborted();
      const block = await file.slice(start, start + blockSize).arrayBuffer();
      await write(['blocks', 'sources'], (tx) => {
        const sources = tx.objectStore('sources');
        const lease = sources.get(id);
        lease.onsuccess = () => {
          if (!lease.result?.pending) {
            tx.abort();
            return;
          }
          tx.objectStore('blocks').add(block, [id, start / blockSize]);
          sources.put({ pending: Date.now() }, id);
        };
      });
      progress?.((start + block.byteLength) / file.size);
    }
    signal?.throwIfAborted();
    await write(['books', 'sources', 'series'], (tx) => {
      const sources = tx.objectStore('sources');
      const lease = sources.get(id);
      lease.onsuccess = () => {
        if (!lease.result?.pending) {
          tx.abort();
          return;
        }
        if (create) tx.objectStore('series').add(create);
        if (book.series && create?.id !== book.series) requireSeries(tx, book.series);
        tx.objectStore('books').add({ ...book, cover, series: book.series ?? createSolo(tx, book) });
        sources.put({ size: file.size, pages }, id);
      };
    });
  } catch (err) {
    await write(['blocks', 'sources'], (tx) => discard(tx, id)).catch(() => {});
    throw err;
  }
}

function requireSeries(tx: IDBTransaction, id: string) {
  const store = tx.objectStore('series');
  const request = store.get(id);
  request.onsuccess = () => {
    if (!request.result) tx.abort();
    // Once the user files other volumes here the series has its own identity.
    else if (request.result.solo) store.put({ ...request.result, solo: false });
  };
}

function patch(tx: IDBTransaction, store: 'books' | 'series', id: string, updates: object) {
  const target = tx.objectStore(store);
  const record = target.get(id);
  record.onsuccess = () => {
    if (!record.result) {
      tx.abort();
      return;
    }
    target.put({ ...record.result, ...updates });
  };
}

export async function updateBook(
  id: string,
  updates: Partial<Pick<Book, 'page' | 'position' | 'lastRead' | 'cover'>>,
) {
  const data = updates.cover ? { ...updates, cover: await updates.cover.arrayBuffer() } : updates;
  return write(['books'], (tx) => patch(tx, 'books', id, data));
}

export async function updateSeries(id: string, updates: Partial<Pick<Series, 'name' | 'cover' | 'order'>>) {
  const data = updates.cover ? { ...updates, cover: await updates.cover.arrayBuffer() } : updates;
  return write(['series'], (tx) =>
    patch(tx, 'series', id, {
      ...data,
      ...('name' in data || data.cover ? { solo: false } : {}),
    }),
  );
}

// Only remove an empty auto-created wrapper. A named/customized series is
// intentionally retained when its last volume moves out.
function pruneSolo(tx: IDBTransaction, id: string) {
  const series = tx.objectStore('series');
  const info = series.get(id);
  info.onsuccess = () => {
    if (!info.result?.solo) return;
    const remaining = tx.objectStore('books').index('series').count(id);
    remaining.onsuccess = () => {
      if (!remaining.result) series.delete(id);
    };
  };
}

function relocate(tx: IDBTransaction, id: string, target: string | null) {
  const books = tx.objectStore('books');
  const req = books.get(id);
  req.onsuccess = () => {
    const book = req.result;
    if (!book) {
      tx.abort();
      return;
    }
    if (book.series === target) return;
    books.put({ ...book, series: target ?? createSolo(tx, book) });
    pruneSolo(tx, book.series);
  };
}

export function moveBooks(ids: string[], target: string | null, create?: Series) {
  return write(['books', 'series'], (tx) => {
    if (create) tx.objectStore('series').add(create);
    if (target) requireSeries(tx, target);
    for (const id of ids) relocate(tx, id, target);
  });
}

function forMembers(tx: IDBTransaction, id: string, action: (book: string) => void) {
  const req = tx.objectStore('books').index('series').getAllKeys(id);
  req.onsuccess = () => req.result.forEach((key) => action(String(key)));
}

export function dissolve(id: string) {
  return write(['books', 'series'], (tx) => {
    forMembers(tx, id, (book) => relocate(tx, book, null));
    tx.objectStore('series').delete(id);
  });
}

export function remove(books: string[], series: string[]) {
  return write(['books', 'series', 'sources', 'blocks', 'previews'], (tx) => {
    function erase(id: string) {
      tx.objectStore('books').delete(id);
      discard(tx, id);
      tx.objectStore('previews').delete(range(id));
    }
    for (const id of books) {
      const req = tx.objectStore('books').get(id);
      req.onsuccess = () => {
        if (!req.result) return;
        erase(id);
        pruneSolo(tx, req.result.series);
      };
    }
    for (const id of series) {
      forMembers(tx, id, erase);
      tx.objectStore('series').delete(id);
    }
  });
}

export function removeHistory(series: string) {
  return write(['books'], (tx) => {
    forMembers(tx, series, (id) => patch(tx, 'books', id, { lastRead: 0 }));
  });
}

export async function preview(book: string, page: number, large = false): Promise<Blob | undefined> {
  const result = await read('previews', (store) => store.get([book, page]));
  return result && (!large || result.large) ? jpeg(result.bytes) : undefined;
}

// Disposable previews only. The archive, shelf covers and reading progress never enter this store.
export async function cachePreview(book: string, page: number, blob: Blob, large = false) {
  const bytes = await blob.arrayBuffer();
  return write(['previews', 'books'], (tx) => {
    const exists = tx.objectStore('books').getKey(book);
    exists.onsuccess = () => {
      if (!exists.result) return;
      const store = tx.objectStore('previews');
      store.put({ bytes, large, created: Date.now() }, [book, page]);
      const size = store.count();
      size.onsuccess = () => {
        const excess = size.result - 512;
        if (excess <= 0) return;
        const oldest = store.index('created').getAllKeys(null, excess);
        oldest.onsuccess = () => oldest.result.forEach((key) => store.delete(key));
      };
    };
  });
}

export function previewBytes(): Promise<number> {
  return read('previews', (store) => store.getAll()).then((rows) =>
    rows.reduce((n, row) => n + row.bytes.byteLength, 0),
  );
}

export function clearPreviews() {
  return write(['previews'], (tx) => tx.objectStore('previews').clear());
}
