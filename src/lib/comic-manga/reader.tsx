import { useEffect, useRef, useState } from 'react';
import { Button, Spinner, Switch } from '@aaronxu-lab/aaron-ui';
import {
  ArrowsInIcon,
  ArrowsOutIcon,
  BookOpenIcon,
  ArrowSquareDownIcon,
  ArrowSquareLeftIcon,
  ArrowSquareRightIcon,
  DotsThreeIcon,
  GearSixIcon,
  InfoIcon,
  ListBulletsIcon,
  FastForwardIcon,
  RewindIcon,
  ImagesIcon,
  SquareHalfIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  FileIcon,
  ImageIcon,
} from '@phosphor-icons/react';
import {
  bytes,
  volumeTitle,
  layoutFor,
  spread,
  stepPage,
  type Book,
  type Preferences,
  type Series,
  type StripPosition,
} from './core.ts';
import { updateBook, updateSeries } from './db.ts';
import { openVolume, thumbnail, type Volume } from './images.ts';
import { useGestures } from './gestures.ts';
import { PageImage, Strip } from './pages.tsx';
import { VolumeContents } from './tiles.tsx';
import { IconButton, Notice, pageLabel, Picture, problem, Sheet, t, useNotice } from './ui.tsx';

const preferenceKey = 'comic-manga.reader';
const settings = t('阅读设置', 'Reading settings');
const nextLabel = t('下一卷', 'Next volume');
const leave = t('退出阅读', 'Close reader');
const previous = t('上一页', 'Previous page');
const following = t('下一页', 'Next page');
const landscape = matchMedia('(orientation: landscape)');
const modes = [
  ['single', t('单页', 'Single'), FileIcon],
  ['double', t('双页', 'Double'), BookOpenIcon],
  ['vertical', t('纵向滚动', 'Vertical'), ArrowSquareDownIcon],
] as const;

function preferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || 'null');
    if (saved && modes.some(([id]) => id === saved.layout)) return saved;
  } catch {
    /* Reading also works without localStorage. */
  }
  return { layout: 'single', autoDouble: true };
}

type ReaderProps = {
  book: Book;
  series?: Series;
  ordered: Book[];
  back: () => void;
  switchVolume: (id: string) => void;
};
type Panel = 'settings' | 'more' | 'info' | 'chapters' | 'cover';
const chapters = t('章节', 'Chapters');
const previewLabel = t('页面预览', 'Pages');
const coverLabel = t('设置封面', 'Set cover');
const bookInfo = t('分卷信息', 'Book info');
const more = t('更多', 'More');
const previousLabel = t('上一卷', 'Previous volume');

export function Reader(props: ReaderProps) {
  const [volume, setVolume] = useState<Volume>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    openVolume(props.book.id)
      .then((value) => {
        if (active) setVolume(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [props.book.id]);
  if (!volume)
    return (
      <div className="loading">
        {error ? (
          <p role="alert">
            {t('无法打开这本漫画，请重新导入原文件。', 'Could not open this book. Reimport the original file.')}
          </p>
        ) : (
          <Spinner size="lg" label={t('正在打开漫画', 'Opening book')} />
        )}
        <Button variant="light" onClick={props.back}>
          {leave}
        </Button>
      </div>
    );
  return <Reading {...props} volume={volume} />;
}

function Reading({ book, series, ordered, back, switchVolume, volume }: ReaderProps & { volume: Volume }) {
  const [page, setPage] = useState(book.page);
  const [target, setTarget] = useState<StripPosition>(book.position ?? { index: book.page });
  const [prefs, setPrefs] = useState(preferences);
  const [wide, setWide] = useState(landscape.matches);
  const [chrome, show] = useState(true);
  const [panel, setPanel] = useState<Panel>();
  const [film, setFilm] = useState(false);
  const [dragSide, setDragSide] = useState(0);
  const bookIndex = ordered.findIndex((b) => b.id === book.id);
  const next = ordered[bookIndex + 1];
  const prev = ordered[bookIndex - 1];
  const close = () => setPanel(undefined);
  const [fullscreen, setFullscreen] = useState(false);
  const [coverPage, setCoverPage] = useState(page);
  const [currentCover, setCurrentCover] = useState(book.cover);
  const [scrub, setScrub] = useState<number>();
  const dragging = useRef(false);
  const view = useRef<HTMLDivElement>(null);
  const { message, notify } = useNotice();
  const { count } = book;
  const layout = layoutFor(prefs, wide);
  const rtl = prefs.rtl ?? book.rtl;
  const double = layout === 'double',
    vertical = layout === 'vertical';
  const pair = spread(page, count, double, rtl);
  const atEnd = pair.includes(count - 1);
  const shown = scrub ?? page;
  const range = spread(shown, count, double, false);
  const direction = (vertical ? prefs.nextOnLeft : rtl) ? -1 : 1;
  const reversed = !vertical && rtl;
  const controls = chrome && (!panel || panel === 'more' || panel === 'info');
  const chapterList = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (panel === 'chapters')
      chapterList.current?.querySelector('.highlight')?.scrollIntoView({ block: 'center' });
  }, [panel]);
  const resetZoom = useGestures(view, vertical, {
    turn: (side, swipe) => {
      if (chrome && !swipe) {
        show(false);
        setFilm(false);
        return;
      }
      turn(side * direction);
    },
    hide: () => {
      show(false);
      setFilm(false);
    },
    preview: (side) => {
      const dest = stepPage(page, side * direction, double);
      const canSlide = side !== 0 && dest >= 0 && dest < count;
      setDragSide(canSlide ? side : 0);
      return canSlide;
    },
    toggle: () => {
      setFilm(false);
      show((v) => !v);
    },
  });

  useEffect(() => {
    function rotate() {
      resetZoom.current();
      setWide(landscape.matches);
    }
    landscape.addEventListener('change', rotate);
    return () => landscape.removeEventListener('change', rotate);
  }, []);
  useEffect(() => {
    void updateBook(book.id, { page, lastRead: Date.now(), ...(!vertical && { position: undefined }) }).catch(
      (err) => notify(problem(err)),
    );
  }, [book.id, page, vertical]);
  useEffect(() => {
    if (vertical) return;
    // Preload the immediately adjacent images without retaining decoded pages.
    for (const delta of [-1, 1]) {
      const index = stepPage(page, delta, double);
      if (index < 0 || index >= count) continue;
      for (const i of spread(index, count, double, rtl)) void volume.page(i).catch(() => {});
    }
  }, [volume, page, layout]);

  useEffect(() => {
    function sync() {
      setFullscreen(!!document.fullscreenElement);
    }
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notify(t('当前浏览器无法全屏。', 'Fullscreen is unavailable in this browser.'));
    }
  }

  function change(updates: Partial<Preferences>) {
    const updated = { ...prefs, ...updates };
    resetZoom.current();
    setDragSide(0);
    if (updated.layout === 'vertical' && !vertical) setTarget({ index: page });
    setPrefs(updated);
    try {
      localStorage.setItem(preferenceKey, JSON.stringify(updated));
    } catch {
      /* Keep settings in memory for this reader. */
    }
  }
  function jump(index: number) {
    resetZoom.current();
    setPage(index);
    if (vertical) setTarget({ index });
  }
  function turn(delta: number) {
    const index = stepPage(page, delta, double);
    if (index >= count) {
      if (next) switchVolume(next.id);
      else {
        show(true);
        notify(t('已读完本卷', 'End of volume'));
      }
      return;
    }
    if (index < 0) {
      if (prev) switchVolume(prev.id);
      else show(true);
      return;
    }
    jump(index);
  }
  async function setCover(group: boolean) {
    try {
      const cover = coverPage === -1 ? currentCover : await thumbnail(await volume.page(coverPage));
      if (group && series) await updateSeries(series.id, { cover });
      else {
        await updateBook(book.id, { cover });
        setCurrentCover(cover);
      }
      close();
      notify(t('封面已更新', 'Cover updated'));
    } catch (err) {
      close();
      notify(problem(err));
    }
  }
  function volumeButton(side: number) {
    const forward = (rtl ? -side : side) > 0;
    const to = forward ? next : prev;
    return (
      <IconButton
        label={forward ? nextLabel : previousLabel}
        disabled={!to}
        onClick={() => to && switchVolume(to.id)}
      >
        {side < 0 ? <RewindIcon weight="fill" /> : <FastForwardIcon weight="fill" />}
      </IconButton>
    );
  }
  function pageButton(side: number) {
    const delta = reversed ? -side : side;
    return (
      <IconButton
        label={delta < 0 ? previous : following}
        disabled={delta < 0 ? pair.includes(0) : atEnd}
        onClick={() => turn(delta)}
      >
        {side < 0 ? <CaretLeftIcon /> : <CaretRightIcon />}
      </IconButton>
    );
  }
  function choices() {
    if (pair.length === 2) return [pair[0], -1, pair[1]];
    return [-1, page];
  }
  const percent = count > 1 ? (shown / (count - 1)) * 100 : 100;
  return (
    <main className="reader" aria-label={book.name}>
      <div ref={view} className={'viewport ' + layout} onContextMenu={(e) => e.preventDefault()}>
        {vertical ? (
          <Strip
            previous={prev}
            next={next}
            switchVolume={switchVolume}
            target={target}
            onPage={setPage}
            count={count}
            volume={volume}
            remember={(position) => {
              void updateBook(book.id, { position }).catch((err) => notify(problem(err)));
            }}
          />
        ) : (
          <div className="page-stage">
            {(dragSide ? [0, dragSide] : [0]).map((side) => {
              const start = stepPage(page, side * direction, double);
              if (start < 0 || start >= count) return null;
              return (
                <div key={start} className="spread" aria-hidden={side !== 0} style={{ left: side * 100 + '%' }}>
                  {spread(start, count, double, rtl).map((index) => (
                    <div key={index} className="page">
                      <PageImage index={index} volume={volume} />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {controls && (
        <>
          <div className="reader-top" hidden={scrub !== undefined}>
            <Button variant="ghost" size="lg" className="reader-back" aria-label={leave} onClick={back}>
              <CaretLeftIcon />
              <span>{series?.name || t('书架', 'Shelf')}</span>
            </Button>
            <div className="reader-title">
              <strong>{volumeTitle(book.name)}</strong>
              <output>
                {range.map((n) => n + 1).join(' - ')} / {count}
              </output>
            </div>
            <div className="reader-tools">
              <IconButton label={bookInfo} onClick={() => setPanel('info')}>
                <InfoIcon />
              </IconButton>
              <IconButton label={more} onClick={() => setPanel('more')}>
                <DotsThreeIcon weight="bold" />
              </IconButton>
            </div>
          </div>
          <div className={'reader-bottom' + (scrub !== undefined ? ' scrubbing' : '')}>
            {!vertical && atEnd && next && scrub === undefined && (
              <Button
                variant="fill"
                className="next-volume"
                aria-label={t('继续到下一卷', 'Continue to next volume')}
                onClick={() => switchVolume(next.id)}
              >
                {nextLabel}
                <CaretRightIcon />
              </Button>
            )}
            {(film || scrub !== undefined) && (
              <div className="film">
                {pageButton(-1)}
                <div className="frames" dir={reversed ? 'rtl' : 'ltr'}>
                  {Array.from({ length: 7 }, (_, i) => {
                    const index = shown + i - 3;
                    if (index < 0 || index >= count) return <span key={index} />;
                    return (
                      <button
                        key={index}
                        onClick={() => jump(index)}
                        aria-current={range.includes(index) ? 'page' : undefined}
                        aria-label={pageLabel(index)}
                      >
                        <PageImage volume={volume} index={index} preview />
                      </button>
                    );
                  })}
                </div>
                {pageButton(1)}
              </div>
            )}
            <div className="progress-row">
              {volumeButton(-1)}
              <div className="track" dir={reversed ? 'rtl' : 'ltr'}>
                <input
                  type="range"
                  aria-label={t('跳转页码', 'Go to page')}
                  min={1}
                  max={count}
                  step={1}
                  aria-valuetext={pageLabel(shown)}
                  value={shown + 1}
                  style={{
                    backgroundImage:
                      'linear-gradient(to ' +
                      (reversed ? 'left' : 'right') +
                      ', var(--gold) ' +
                      percent +
                      '%, #ffffff45 ' +
                      percent +
                      '%)',
                  }}
                  onPointerDown={(e) => {
                    dragging.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setScrub(page);
                  }}
                  onChange={(e) => {
                    const n = e.currentTarget.valueAsNumber - 1;
                    if (dragging.current) setScrub(n);
                    else jump(n);
                  }}
                  onLostPointerCapture={(e) => {
                    dragging.current = false;
                    jump(e.currentTarget.valueAsNumber - 1);
                    setScrub(undefined);
                  }}
                />
                {scrub !== undefined && <b style={{ insetInlineStart: percent + '%' }}>{shown + 1}</b>}
              </div>
              {volumeButton(1)}
            </div>
            <div className="reader-dock">
              <button onClick={() => setPanel('chapters')}>
                <ListBulletsIcon />
                {chapters}
              </button>
              <button aria-pressed={film} onClick={() => setFilm((v) => !v)}>
                <ImagesIcon />
                {previewLabel}
              </button>
              <button aria-label={settings} onClick={() => setPanel('settings')}>
                <GearSixIcon />
                {t('阅读设置', 'Settings')}
              </button>
            </div>
          </div>
        </>
      )}
      {panel === 'chapters' && (
        <Sheet title={series?.name || chapters} close={close} variant="chapters">
          <div className="volume-grid list" ref={chapterList}>
            {ordered.map((b) => (
              <button
                key={b.id}
                className={'tile' + (b.id === book.id ? ' highlight' : '')}
                aria-current={b.id === book.id ? 'true' : undefined}
                onClick={() => {
                  close();
                  if (b.id !== book.id) switchVolume(b.id);
                }}
              >
                <VolumeContents
                  book={b.id === book.id ? { ...b, cover: currentCover, lastRead: Date.now(), page } : b}
                  mode="list"
                />
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {panel === 'more' && (
        <Sheet title={more} variant="menu" close={close}>
          <div className="group">
            <button
              onClick={() => {
                setCoverPage(page);
                setPanel('cover');
              }}
            >
              <ImageIcon />
              {coverLabel}
            </button>
            <button onClick={back}>
              <ListBulletsIcon />
              {t('查看全部分卷', 'View all volumes')}
            </button>
            {document.fullscreenEnabled && (
              <button
                onClick={() => {
                  close();
                  void toggleFullscreen();
                }}
              >
                {fullscreen ? <ArrowsInIcon /> : <ArrowsOutIcon />}
                {fullscreen ? t('退出全屏', 'Exit fullscreen') : t('全屏阅读', 'Fullscreen')}
              </button>
            )}
          </div>
        </Sheet>
      )}
      {panel === 'info' && (
        <Sheet title={bookInfo} variant="alert" close={close}>
          <div className="book-info">
            <Picture blob={currentCover} />
            <div>
              <strong>{book.name}</strong>
              <p>
                {t(count + ' 页', count + ' pages')} · {bytes(book.size)}
              </p>
              <p>{t('本机', 'On device')} · EPUB</p>
              <p>
                {t('导入于 ', 'Imported ')}
                {new Date(book.created).toLocaleDateString()}
              </p>
            </div>
          </div>
        </Sheet>
      )}
      {panel === 'cover' && (
        <Sheet title={coverLabel} variant="alert" close={close}>
          <div className="cover-pick">
            {choices().map((i) => (
              <button key={i} aria-pressed={i === coverPage} onClick={() => setCoverPage(i)}>
                <span>
                  {i === -1 ? (
                    <Picture blob={currentCover} />
                  ) : (
                    <PageImage key={i} volume={volume} index={i} preview />
                  )}
                  {i === coverPage && <CheckIcon className="checkmark" weight="bold" />}
                </span>
                {i === -1 ? t('当前封面', 'Current') : pageLabel(i)}
              </button>
            ))}
          </div>
          <Button size="lg" variant="fill" disabled={coverPage === -1} onClick={() => setCover(false)}>
            {t('设为本卷封面', 'Use as volume cover')}
          </Button>
          {series && (
            <Button size="lg" variant="light" onClick={() => setCover(true)}>
              {t('设为系列封面', 'Use as series cover')}
            </Button>
          )}
        </Sheet>
      )}
      {panel === 'settings' && (
        <Sheet title={settings} variant="panel" close={close}>
          <div className="setting-segments">
            <div>
              <h3>{vertical ? t('点击哪侧翻到下一页', 'Tap side for next') : t('翻页方向', 'Flip direction')}</h3>
              <div className="segments">
                {(vertical ? [true, false] : [false, true]).map((left) => (
                  <button
                    key={String(left)}
                    aria-label={
                      vertical ? undefined : left ? t('从右向左', 'Right to left') : t('从左向右', 'Left to right')
                    }
                    aria-pressed={vertical ? !!prefs.nextOnLeft === left : rtl === left}
                    onClick={() => change(vertical ? { nextOnLeft: left } : { rtl: left })}
                  >
                    {vertical ? (
                      <SquareHalfIcon weight="fill" style={{ transform: left ? 'none' : 'rotate(180deg)' }} />
                    ) : left ? (
                      <ArrowSquareLeftIcon />
                    ) : (
                      <ArrowSquareRightIcon />
                    )}
                    {vertical
                      ? left
                        ? t('左侧', 'Left')
                        : t('右侧', 'Right')
                      : left
                        ? t('从右向左', 'To left')
                        : t('从左向右', 'To right')}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3>{t('页面布局', 'Page layout')}</h3>
              <div className="segments">
                {modes
                  .filter(([id]) => wide || id !== 'double')
                  .map(([id, label, Icon]) => (
                    <button
                      key={id}
                      aria-pressed={layout === id}
                      onClick={() =>
                        change({
                          layout: id,
                          autoDouble: id === 'double' || (id === 'single' && wide ? false : prefs.autoDouble),
                        })
                      }
                    >
                      <Icon />
                      {label}
                    </button>
                  ))}
              </div>
            </div>
          </div>
          {!vertical && (
            <label className="line">
              {t('横屏自动双页', 'Double pages in landscape')}
              <Switch
                checked={prefs.autoDouble}
                onCheckedChange={(v) => change({ autoDouble: v, layout: v ? prefs.layout : 'single' })}
              />
            </label>
          )}
          <p className="note">
            {t(
              '轻点中央显示或隐藏工具栏，轻点两侧翻页。双击或双指缩放。',
              'Tap the center for controls and the sides to turn pages. Double-tap or pinch to zoom.',
            )}
          </p>
        </Sheet>
      )}
      <Notice message={message} />
    </main>
  );
}
