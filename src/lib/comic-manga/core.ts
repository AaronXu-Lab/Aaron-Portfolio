export type StripPosition = { index: number; ratio?: number; offset?: number; atEnd?: boolean };

export function localId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('');
}

export type Book = {
  id: string;
  name: string;
  size: number;
  count: number;
  cover: Blob;
  created: number;
  lastRead: number;
  page: number;
  position?: StripPosition;
  rtl: boolean;
  series: string;
};
export type Series = {
  id: string;
  name: string;
  cover?: Blob;
  order?: string[];
  solo?: boolean;
  created: number;
};
export type Library = { books: Book[]; series: Series[] };
export type Layout = 'single' | 'double' | 'vertical';
export type Preferences = { layout: Layout; autoDouble: boolean; rtl?: boolean; nextOnLeft?: boolean };

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
export function volumes(library: Library, series: Series) {
  return orderVolumes(
    library.books.filter((book) => book.series === series.id),
    series,
  );
}

function orderVolumes(books: Book[], series: Series) {
  const rank = new Map(series.order?.map((id, i) => [id, i]));
  const pos = (book: Book) => rank.get(book.id) ?? rank.size;
  return books.sort((a, b) => pos(a) - pos(b) || collator.compare(a.name, b.name));
}

export function layoutFor(prefs: Preferences, landscape: boolean): Layout {
  if (prefs.layout === 'vertical') return 'vertical';
  return landscape && (prefs.autoDouble || prefs.layout === 'double') ? 'double' : 'single';
}

export function spread(page: number, count: number, double: boolean, rtl: boolean) {
  const first = double ? page - (page % 2) : page;
  if (!double || first + 1 >= count) return [first];
  return rtl ? [first + 1, first] : [first, first + 1];
}

export function stepPage(page: number, delta: number, double: boolean) {
  return double ? page - (page % 2) + 2 * delta : page + delta;
}

export function bytes(n: number) {
  if (n < 1024) return n + ' B';
  if (n < 1024 ** 2) return Math.ceil(n / 1024) + ' KB';
  if (n < 1024 ** 3) return (n / 1024 ** 2).toFixed(1) + ' MB';
  return (n / 1024 ** 3).toFixed(2) + ' GB';
}

export function latest(books: Book[]) {
  return books.reduce<Book | undefined>((last, b) => (b.lastRead > (last?.lastRead ?? 0) ? b : last), undefined);
}

export function shelfSeries(library: Library) {
  const groups = new Map(library.series.map((series) => [series.id, { series, books: [] as Book[] }]));
  for (const book of library.books) groups.get(book.series)?.books.push(book);
  return Array.from(groups.values(), ({ series, books }) => ({
    series,
    books: orderVolumes(books, series),
    recent: latest(books),
  })).sort((a, b) => b.series.created - a.series.created);
}

// Match the Swift filename display rule, while keeping the full name for natural sorting.
export function volumeTitle(name: string) {
  return name.replace(/^\d+_/, '') || name;
}

export function proposedName(files: { name: string }[]) {
  const names = files.map((f) => f.name.replace(/\.epub$/i, '').trim());
  if (!names.length) return '';
  if (names.length === 1) return names[0].slice(0, 100);
  const first = names[0]
    .replace(/(?:vol\.?|第|卷|#)?\s*\d+\s*[卷册話话集]?$/i, '')
    .replace(/[ _.-]+$/, '')
    .trim();
  return first && names.every((name) => name.startsWith(first)) ? first.slice(0, 100) : '';
}
