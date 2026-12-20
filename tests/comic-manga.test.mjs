import test from 'node:test';
import assert from 'node:assert/strict';
import { DOMParser } from '@xmldom/xmldom';
import 'fake-indexeddb/auto';
import { zipSync, strToU8 } from 'fflate';
import { indexEpub, localPath } from '../src/lib/comic-manga/epub.ts';
import {
  layoutFor,
  spread,
  stepPage,
  volumes,
  shelfSeries,
  proposedName,
  volumeTitle,
} from '../src/lib/comic-manga/core.ts';
import * as db from '../src/lib/comic-manga/db.ts';

globalThis.DOMParser = DOMParser;
const epub = (html, extra = {}) =>
  new Blob([
    zipSync({
      'META-INF/container.xml': strToU8(
        '<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>',
      ),
      'OPS/book.opf': strToU8(`<package xmlns="http://www.idpf.org/2007/opf">
    <manifest>
      <item id="cover" properties="cover-image" href="cover.jpg"/>
      <item id="a" href="text/1.xhtml"/>
      <item id="b" href="img/3.png"/>
    </manifest>
    <spine page-progression-direction="rtl"><itemref idref="b"/><itemref idref="a"/></spine>
  </package>`),
      'OPS/cover.jpg': strToU8('cover'),
      'OPS/img/3.png': strToU8('three'),
      'OPS/img/2 中文.jpg': strToU8('two'),
      'OPS/text/1.xhtml': strToU8(html),
      ...extra,
    }),
  ]);

test('EPUB spine, not filename order, controls the pages. Handles SVG, escaped paths, repeats and separate covers', async () => {
  const result = await indexEpub(
    epub(`<html xmlns="http://www.w3.org/1999/xhtml">
    <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
      <image xlink:href="../img/2%20中文.jpg#x"/>
    </svg>
    <img src="../img/3.PNG"/><img src="https://example.org/img.jpg"/>
  </html>`),
  );
  assert.equal(result.rtl, true);
  assert.deepEqual(result.pages, ['OPS/img/3.png', 'OPS/img/2 中文.jpg', 'OPS/img/3.png']);
  assert.equal(result.cover, 'OPS/cover.jpg');
  assert.equal(await (await result.archive.image(result.pages[1])).text(), 'two');
});

test('rejects invalid books, empty spines, XML entities and cancelled imports', async () => {
  await assert.rejects(indexEpub(new Blob(['bad'])));
  await assert.rejects(indexEpub(epub('<html/>', { 'OPS/book.opf': strToU8('<package/>') })), /no-images/);
  await assert.rejects(indexEpub(epub('<!DOCTYPE html [<!ENTITY a "hello">]><html/>')), /invalid/);
  await assert.rejects(indexEpub(epub('<html/>'), AbortSignal.abort()), { name: 'AbortError' });
});

test('references cannot escape the archive or address remote resources', () => {
  for (const path of [
    'https://example.org',
    '//example.org',
    'data:x',
    '../../a',
    '%2e%2e/%2e%2e/a',
    'javascript:alert(1)',
  ]) {
    assert.equal(localPath('a/b.xhtml', path), '');
  }
  assert.equal(localPath('OPS/a/b.xhtml', '../c/page%231.jpg?x'), 'OPS/c/page#1.jpg');
});

test('manual order precedes naturally sorted new volumes', () => {
  const books = ['10', '3', '2', '5'].map((id) => ({ id, name: '漫画 ' + id, series: 's' }));
  books.push({ id: 'x', name: '1', series: null });
  const sorted = (order) => volumes({ books }, { id: 's', order }).map((b) => b.id);
  assert.deepEqual(sorted(), ['2', '3', '5', '10']);
  assert.deepEqual(sorted(['5', 'deleted', '3']), ['5', '3', '2', '10']);
});

test('RTL affects physical order only. Rotating preserves the selected page, including a lone last page', () => {
  assert.deepEqual(spread(3, 5, true, true), [3, 2]);
  assert.deepEqual(spread(4, 5, true, true), [4]);
  assert.deepEqual(spread(3, 5, false, true), [3]);
  assert.equal(stepPage(3, -1, true), 0);
  assert.equal(stepPage(2, 1, true), 4);
  assert.equal(layoutFor({ layout: 'single', autoDouble: true }, true), 'double');
  assert.equal(layoutFor({ layout: 'single', autoDouble: false }, true), 'single');
  assert.equal(layoutFor({ layout: 'double' }, false), 'single');
  assert.equal(layoutFor({ layout: 'vertical', autoDouble: true }, true), 'vertical');
});

test('new and legacy books form series, with one current reading record per series', () => {
  const books = [
    { id: 'one', series: 's', name: '10_第十卷', lastRead: 40, page: 9 },
    { id: 'two', series: 's', name: '2_第二卷', lastRead: 18, page: 50 },
    { id: 'solo', series: 'z', name: 'Solo', lastRead: 0, page: 0 },
  ];
  const series = [
    { id: 's', name: 'New', created: 100 },
    { id: 'z', name: 'Solo', created: 50 },
  ];
  const grouped = shelfSeries({ books, series });
  assert.deepEqual(
    grouped.map((g) => g.series.id),
    ['s', 'z'],
  );
  assert.deepEqual(
    grouped[0].books.map((b) => b.id),
    ['two', 'one'],
  );
  assert.equal(grouped[0].recent.page, 9);
  assert.equal(grouped[1].recent, undefined);
  assert.equal(volumeTitle('10_第十卷'), '第十卷');
  assert.equal(volumeTitle('A_B'), 'A_B');
  const names = (...values) => proposedName(values.map((name) => ({ name: name + '.epub' })));
  assert.equal(names('漫游星河 1', '漫游星河 2', '漫游星河 10'), '漫游星河');
  assert.equal(names('星空 第1卷', '星空 第12卷'), '星空');
  assert.equal(names('X Vol. 12', 'Y Vol. 4'), '');
  assert.equal(names('单本 01'), '单本 01');
});

test('v1 upgrade wraps standalone books without rewriting sources, covers or progress', async () => {
  // Use a separate factory so the migration and first-run schema both get exercised.
  const factory = globalThis.indexedDB;
  globalThis.indexedDB = new (await import('fake-indexeddb')).IDBFactory();
  try {
    const migrated = await import('../src/lib/comic-manga/db.ts?legacy');
    const legacy = await new Promise((resolve, reject) => {
      const req = indexedDB.open('comic-manga', 1);
      req.onupgradeneeded = () => {
        const old = req.result;
        old.createObjectStore('books', { keyPath: 'id' }).createIndex('series', 'series');
        old.createObjectStore('series', { keyPath: 'id' });
        old.createObjectStore('sources').createIndex('pending', 'pending');
        old.createObjectStore('blocks');
        old.createObjectStore('previews').createIndex('created', 'created');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = legacy.transaction(['books', 'series', 'sources', 'blocks'], 'readwrite');
    const bytes = strToU8('unchanged').buffer;
    tx.objectStore('series').add({ id: 'keep', name: 'Original', order: ['b'], cover: bytes });
    tx.objectStore('books').add({
      id: 'a',
      name: 'Standalone',
      series: null,
      created: 123,
      cover: bytes,
      page: 61,
      lastRead: 456,
      position: { index: 61, offset: 0.25 },
    });
    tx.objectStore('books').add({ id: 'b', name: 'Volume 2', series: 'keep', page: 2 });
    tx.objectStore('sources').put({ size: 9, pages: ['a.jpg'] }, 'a');
    tx.objectStore('blocks').put(bytes, ['a', 0]);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = reject;
    });
    legacy.close();
    const groups = shelfSeries(await migrated.library());
    assert.equal(groups.length, 2);
    const single = groups.find((g) => g.series.name === 'Standalone');
    assert.equal(single.recent.page, 61);
    assert.equal(single.recent.position.offset, 0.25);
    assert.equal(single.recent.lastRead, 456);
    assert.equal(single.recent.series, single.series.id);
    assert.equal(await single.recent.cover.text(), 'unchanged');
    assert.deepEqual(groups.find((g) => g.series.id === 'keep').series.order, ['b']);
    assert.equal(
      new TextDecoder().decode(await (await migrated.source('a')).file.readUint8Array(0, 9)),
      'unchanged',
    );
  } finally {
    globalThis.indexedDB = factory;
  }
});

test('archive and metadata commit together. Clearing previews preserves books, covers, order and progress', async () => {
  const series = { id: 's', name: '系列' };
  const book = { id: 'a', name: '第一卷', series: 's', page: 0, cover: new Blob(['art']) };
  const content = { file: new Blob(['original']), pages: ['a', 'b'] };
  await db.addBook(book, content, series);
  await assert.rejects(db.addBook({ ...book, series: 'dup' }, content, { id: 'dup' }));
  await assert.rejects(db.addBook({ ...book, id: 'bad', series: 'missing' }, content));
  assert.equal(await db.source('bad'), undefined);
  await db.updateBook('a', { page: 1, lastRead: 500 });
  await db.updateSeries('s', { order: ['a'] });
  await db.cachePreview('a', 0, new Blob(['test']));
  assert.equal(await db.previewBytes(), 4);
  await db.clearPreviews();
  assert.equal(await db.previewBytes(), 0);
  const shelf = await db.library();
  assert.equal(shelf.books[0].page, 1);
  assert.equal(await shelf.books[0].cover.text(), 'art');
  assert.deepEqual(shelf.series, [{ ...series, order: ['a'] }]);
  assert.equal(new TextDecoder().decode(await (await db.source('a')).file.readUint8Array(0, 100)), 'original');
  await db.dissolve('s');
  const split = await db.library();
  assert.equal(split.series.length, 1);
  assert.equal(split.series[0].name, book.name);
  assert.equal(split.books[0].series, split.series[0].id);
  assert.equal(split.books[0].page, 1);
  await db.moveBooks(['a'], 's', series);
  await db.cachePreview('a', 1, new Blob(['test']));
  await db.remove([], ['s']);
  assert.equal(await db.source('a'), undefined);
  assert.equal(await db.previewBytes(), 0);
  assert.deepEqual(await db.library(), { books: [], series: [] });
});

test('multi-block import can be cancelled and retried, and random reads cross storage boundaries', async () => {
  const size = 2 * 1024 ** 2;
  const book = { id: 'blocks', name: 'Large', series: null, cover: new Blob(['art']) };
  const file = new Blob([new Uint8Array(size - 2), 'across', new Uint8Array(size)]);
  const content = { file, pages: [] };
  const controller = new AbortController();
  await assert.rejects(
    db.addBook(book, content, undefined, controller.signal, (fraction) => {
      if (fraction > 0) controller.abort();
    }),
    { name: 'AbortError' },
  );
  assert.equal(await db.source(book.id), undefined);
  assert.equal((await db.library()).books.length, 0);
  await db.addBook(book, content);
  const { file: reader } = await db.source(book.id);
  assert.equal(new TextDecoder().decode(await reader.readUint8Array(size - 2, 6)), 'across');
  assert.equal((await reader.readUint8Array(file.size - 1, 200)).byteLength, 1);
  await db.remove([book.id], []);
  assert.equal(await db.source(book.id), undefined);
});

test('a stored book can reopen directly from its seekable blocks and recover its reading position', async () => {
  const blob = epub('<html><img src="../img/3.png"/></html>');
  const { pages } = await indexEpub(blob);
  const book = { id: 'reopen', name: 'Reopen', series: null, cover: new Blob(['art']) };
  await db.addBook(book, { file: blob, pages });
  const position = { index: 1, ratio: 0.45, offset: 0.731 };
  await db.updateBook(book.id, { page: 1, position });
  const original = await db.source(book.id);
  const { openArchive } = await import('../src/lib/comic-manga/epub.ts');
  const archive = await openArchive(original.file);
  assert.equal(await (await archive.image(original.pages[1])).text(), 'three');
  assert.deepEqual((await db.library()).books[0].position, position);
  await db.remove([book.id], []);
});

test('offline navigation handles the reader hash and never intercepts unrelated requests', async () => {
  const { readFile } = await import('node:fs/promises');
  const { runInNewContext } = await import('node:vm');
  const worker = await readFile(new URL('../src/lib/comic-manga/sw.js', import.meta.url), 'utf8');
  const root = 'https://host.test/tools/comic-manga/';
  const listeners = {};
  const context = {
    self: {
      registration: { scope: root },
      addEventListener: (event, fn) => {
        listeners[event] = fn;
      },
    },
    __SHELL__: ['./', 'app.js'],
    URL,
    caches: { open: async () => ({ match: async (key) => key }) },
  };
  runInNewContext(worker, context);
  const fetch = (url, method = 'GET') => {
    let response;
    listeners.fetch({
      request: { method, url },
      respondWith: (value) => {
        response = value;
      },
    });
    return response;
  };
  assert.equal(await fetch(root + '?qa#read/a'), root);
  assert.equal(await fetch(root + 'index.html#series/b'), root);
  assert.equal(await fetch(root + 'app.js'), root + 'app.js');
  assert.equal(fetch(root + 'a.epub'), undefined);
  assert.equal(fetch(root, 'POST'), undefined);
  assert.equal(fetch('https://host.test/tools/wardrobe/'), undefined);
});

test('merging auto series, hiding history and splitting retain every volume and position', async () => {
  const original = { file: new Blob(['epub']), pages: ['1', '2', '3'] };
  for (const id of ['vol2', 'vol10']) {
    await db.addBook({ id, name: id, series: null, cover: new Blob([id]), lastRead: 50, page: 2 }, original);
  }
  assert.equal((await db.library()).series.length, 2);
  await db.moveBooks(['vol2', 'vol10'], 'set', { id: 'set', name: 'Set', created: 20 });
  let groups = shelfSeries(await db.library());
  assert.equal(groups.length, 1);
  assert.deepEqual(
    groups[0].books.map((b) => b.id),
    ['vol2', 'vol10'],
  );
  await db.removeHistory('set');
  groups = shelfSeries(await db.library());
  assert.equal(groups[0].recent, undefined);
  assert.equal(groups[0].books[0].page, 2);
  await db.dissolve('set');
  groups = shelfSeries(await db.library());
  assert.equal(groups.length, 2);
  for (const g of groups) {
    assert.equal(g.books.length, 1);
    assert.equal(g.books[0].page, 2);
    assert.equal(g.books[0].name, g.series.name);
    assert.equal((await db.source(g.books[0].id)).pages.length, 3);
  }
  await db.remove(['vol2', 'vol10'], []);
  assert.deepEqual(await db.library(), { books: [], series: [] });
});
