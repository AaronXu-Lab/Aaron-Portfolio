import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Spinner } from '@aaronxu-lab/aaron-ui';
import { BookIcon, BooksIcon, CheckIcon, ClockCounterClockwiseIcon, DotsThreeIcon } from '@phosphor-icons/react';
import { volumeTitle, type Book, type Series } from './core.ts';
import { recordImage } from './images.ts';
import { bookCount, IconButton, pageLabel, Picture, t } from './ui.tsx';

export type ViewMode = 'thumbnail' | 'list' | 'cell';

export function Tile({
  children,
  selected,
  open,
  hold,
  className = '',
  label,
}: {
  children: ReactNode;
  selected?: boolean;
  open: () => void;
  hold: () => void;
  className?: string;
  label?: string;
}) {
  const timer = useRef(0),
    held = useRef(false),
    origin = useRef([0, 0]);
  const clear = () => clearTimeout(timer.current);
  useEffect(() => clear, []);
  return (
    <button
      className={'tile ' + className}
      aria-label={label}
      aria-pressed={selected}
      onPointerDown={(e) => {
        clear();
        held.current = false;
        if (selected !== undefined || e.button !== 0) return;
        origin.current = [e.clientX, e.clientY];
        timer.current = window.setTimeout(() => {
          held.current = true;
          hold();
        }, 500);
      }}
      onPointerMove={(e) => {
        if (Math.hypot(e.clientX - origin.current[0], e.clientY - origin.current[1]) > 10) clear();
      }}
      onPointerUp={clear}
      onPointerLeave={clear}
      onPointerCancel={clear}
      onContextMenu={(e) => {
        e.preventDefault();
        if (e.button === 2 && !held.current && selected === undefined) hold();
      }}
      onClick={(e) => {
        if (held.current && e.detail) held.current = false;
        else open();
      }}
    >
      {children}
      {selected !== undefined && <span className="selection">{selected && <CheckIcon weight="bold" />}</span>}
    </button>
  );
}

// CMThumbnails uses a square canvas, revealing successive spines toward the right.
export function SeriesCover({ series, books }: { series: Series; books: Book[] }) {
  const covers = books.slice(0, 5).map((b) => b.cover);
  if (series.cover) covers[0] = series.cover;
  return (
    <span className="stack">
      {covers.length === 0 ? (
        <BooksIcon size={52} />
      ) : covers.length === 1 ? (
        <Picture blob={covers[0]} loading="lazy" />
      ) : (
        covers.map((cover, i) => {
          const size = 100 - i;
          const center = 100 / 3 + (25 - (24.5 * 2) / 3) * i + ((5 - covers.length) * 100) / 24;
          return (
            <Picture
              key={i}
              blob={cover}
              loading="lazy"
              style={{
                width: (size * 2) / 3 + '%',
                height: size + '%',
                left: center - size / 3 + '%',
                top: i / 2 + '%',
                zIndex: 5 - i,
                filter: 'brightness(' + (1 - i * 0.15) + ')',
                objectFit: 'cover',
              }}
            />
          );
        })
      )}
    </span>
  );
}

export function RecordPicture({ book }: { book: Book }) {
  const [image, setImage] = useState<Blob>();
  useEffect(() => {
    const controller = new AbortController();
    setImage(undefined);
    recordImage(book, controller.signal)
      .then((blob) => {
        if (!controller.signal.aborted) setImage(blob);
      })
      .catch(() => {
        if (!controller.signal.aborted) setImage(book.cover);
      });
    return () => controller.abort();
  }, [book.id, book.page]);
  return image ? <Picture blob={image} /> : <Spinner label={t('正在加载内页', 'Loading last page')} />;
}

export function RecordLine({ book, seriesTitle }: { book: Book; seriesTitle?: string }) {
  if (seriesTitle === volumeTitle(book.name))
    return (
      <span className="record-line">
        {pageLabel(book.page)} / {book.count}
      </span>
    );
  return (
    <span className="record-line">
      <span>{volumeTitle(book.name)}</span>
      <span> - {pageLabel(book.page)}</span>
    </span>
  );
}

export function VolumeContents({ book, mode }: { book: Book; mode: ViewMode }) {
  const name = volumeTitle(book.name);
  return (
    <>
      {mode !== 'cell' && (
        <span className="volume-art">
          <Picture loading="lazy" blob={book.cover} />
        </span>
      )}
      <span className="volume-label">
        <strong>{name}</strong>
        {mode === 'list' && (
          <small>
            {t(book.count + ' 页', book.count + ' pages')}
            {book.lastRead ? ' · ' + pageLabel(book.page) : ''}
          </small>
        )}
      </span>
    </>
  );
}

export function DetailCard({
  series,
  books,
  recent,
  read,
  locate,
  history,
}: {
  series: Series;
  books: Book[];
  recent?: Book;
  read: (id: string) => void;
  locate: () => void;
  history: () => void;
}) {
  const active = recent ?? books[0];
  if (!active) return null;
  const start = () => read(active.id);
  const label = recent ? t('继续阅读', 'Continue reading') : t('开始阅读', 'Start reading');
  return (
    <aside className={'detail-card' + (recent ? ' has-record' : '')}>
      <button
        className="record-art"
        aria-label={t('打开', 'Open') + ' ' + volumeTitle(active.name)}
        onClick={start}
      >
        {recent ? <RecordPicture book={recent} /> : <Picture blob={series.cover || active.cover} />}
      </button>
      <div className="record-copy">
        <div className="series-info">
          <h2>{series.name}</h2>
          <small>{bookCount(books.length)}</small>
        </div>
        {recent && (
          <>
            <button className="last-read resume-mobile" onClick={start} aria-label={label}>
              <span>{t('上次阅读', 'Last read')}</span>
              <RecordLine book={recent} />
            </button>
            <button
              className="last-read locate"
              onClick={locate}
              aria-label={t('定位上次阅读的分卷', 'Locate last read volume')}
            >
              <span>{t('上次阅读', 'Last read')}</span>
              <RecordLine book={recent} />
            </button>
          </>
        )}
        <div className="card-actions">
          <Button variant="fill" size="lg" onClick={start}>
            {recent ? <ClockCounterClockwiseIcon /> : <BookIcon />}
            {label}
          </Button>
          {recent && (
            <IconButton label={t('阅读记录选项', 'Reading history options')} onClick={history}>
              <DotsThreeIcon weight="bold" />
            </IconButton>
          )}
        </div>
      </div>
      {recent && (
        <div className="record-menu">
          <IconButton label={t('阅读记录选项', 'Reading history options')} onClick={history}>
            <DotsThreeIcon weight="bold" />
          </IconButton>
        </div>
      )}
    </aside>
  );
}
