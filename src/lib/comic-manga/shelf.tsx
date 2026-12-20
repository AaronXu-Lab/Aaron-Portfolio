import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@aaronxu-lab/aaron-ui';
import {
  ArrowSquareDownIcon,
  CaretLeftIcon,
  CheckIcon,
  DotsThreeIcon,
  FolderSimpleMinusIcon,
  FolderSimplePlusIcon,
  GearSixIcon,
  GridFourIcon,
  ListBulletsIcon,
  ListNumbersIcon,
  PencilSimpleIcon,
  TableIcon,
  TrashIcon,
  XCircleIcon,
} from '@phosphor-icons/react';
import { latest, shelfSeries, volumes, type Library, type Series } from './core.ts';
import * as db from './db.ts';
import { Install, StorageSheet } from './pwa.tsx';
import { Confirm, Destination, EditSeries, Reorder } from './organize.tsx';
import {
  DetailCard,
  RecordLine,
  RecordPicture,
  SeriesCover,
  Tile,
  VolumeContents,
  type ViewMode,
} from './tiles.tsx';
import { appName, bookCount, cancel, IconButton, importing, Notice, Sheet, t, useNotice } from './ui.tsx';

type Panel =
  'storage' | 'menu' | 'edit' | 'order' | 'dissolve' | 'move' | 'remove' | 'import' | 'layout' | 'history';
const select = t('选择', 'Select');
const remove = t('删除', 'Delete');
const dissolve = t('解散系列', 'Ungroup series');
const shelfName = t('书架', 'Shelf');
const edit = t('编辑系列', 'Edit series');
const order = t('分卷排序', 'Volume order');
const historyLabel = t('从最近阅读移除', 'Remove from recently reading');
const modes = [
  ['thumbnail', t('缩略图', 'Thumbnails'), GridFourIcon],
  ['list', t('列表', 'List'), ListBulletsIcon],
  ['cell', t('单元格', 'Cells'), TableIcon],
] as const;
const modeKey = 'comic-manga.detail-layout';
function viewMode(): ViewMode {
  try {
    return modes.find(([id]) => id === localStorage.getItem(modeKey))?.[0] ?? 'thumbnail';
  } catch {
    return 'thumbnail';
  }
}

type ShelfProps = {
  library: Library;
  current?: Series;
  reload: () => Promise<void>;
  read: (id: string) => void;
  enter: (id: string) => void;
  back: () => void;
};

export function Shelf({ library, current, reload, read, enter, back }: ShelfProps) {
  const [panel, setPanel] = useState<Panel>();
  const [files, setFiles] = useState<File[]>([]);
  const [selected, setSelected] = useState<string[]>();
  const [history, setHistory] = useState<Series>();
  const [mode, setMode] = useState(viewMode);
  const picker = useRef<HTMLInputElement>(null),
    recentRow = useRef<HTMLDivElement>(null),
    grid = useRef<HTMLDivElement>(null);
  const { message, notify } = useNotice();
  const books = useMemo(() => (current ? volumes(library, current) : []), [library, current]);
  const groups = useMemo(() => (current ? [] : shelfSeries(library)), [library, current]);
  const recent = groups
    .flatMap(({ series, recent }) => (recent ? [{ series, book: recent }] : []))
    .sort((a, b) => b.book.lastRead - a.book.lastRead)
    .slice(0, 10);
  const record = latest(books);
  const ids = current ? books.map((b) => b.id) : groups.map((g) => g.series.id);
  const chosenGroups = groups.filter((g) => selected?.includes(g.series.id));
  const chosenBooks = current ? (selected ?? []) : chosenGroups.flatMap((g) => g.books.map((b) => b.id));
  const canMove = !!current || chosenGroups.every((g) => g.series.solo && g.books.length === 1);
  const empty = !ids.length;
  const LayoutIcon = modes.find(([id]) => id === mode)![2];

  useEffect(() => {
    if (!current || !record) return;
    const active = grid.current?.querySelector('.highlight');
    if (active) active.scrollIntoView({ block: 'nearest' });
  }, [current?.id, mode, record?.id]);

  function close() {
    setPanel(undefined);
    setFiles([]);
    setHistory(undefined);
  }
  function finish(text?: string) {
    close();
    setSelected(undefined);
    if (current?.solo && (panel === 'move' || panel === 'remove') && chosenBooks.length === books.length) {
      back();
      return;
    }
    if (text) notify(text);
    void reload();
  }
  function historyMenu(series: Series) {
    setHistory(series);
    setPanel('history');
  }
  function tileActions(id: string, onTap: () => void) {
    return {
      selected: selected?.includes(id),
      hold: () => setSelected([id]),
      open: () => {
        if (selected)
          setSelected(selected.includes(id) ? selected.filter((key) => key !== id) : [...selected, id]);
        else onTap();
      },
    };
  }
  const actions = { close, finish };
  const add = () => picker.current?.click();
  const importAction = (
    <IconButton label={importing} onClick={add}>
      <ArrowSquareDownIcon />
    </IconButton>
  );
  const options = (
    <IconButton label={t('系列选项', 'Series options')} onClick={() => setPanel('menu')}>
      <DotsThreeIcon weight="bold" />
    </IconButton>
  );
  return (
    <main
      className={'shelf' + (empty ? ' empty' : '') + (current ? ' detail' : '') + (selected ? ' selecting' : '')}
    >
      <input
        hidden
        ref={picker}
        type="file"
        accept=".epub,application/epub+zip"
        multiple
        onChange={(e) => {
          const list = Array.from(e.target.files || []);
          e.target.value = '';
          if (list.length) {
            setFiles(list);
            setPanel('import');
          }
        }}
      />
      <div className="toolbar">
        {selected ? (
          <>
            <Button variant="ghost" onClick={() => setSelected(selected.length === ids.length ? [] : ids)}>
              {selected.length === ids.length ? t('取消全选', 'Deselect all') : t('全选', 'Select all')}
            </Button>
            <strong>{t('已选 ' + selected.length + ' 项', selected.length + ' selected')}</strong>
            <Button variant="ghost" onClick={() => setSelected(undefined)}>
              {cancel}
            </Button>
          </>
        ) : current ? (
          <>
            <IconButton label={shelfName} onClick={back}>
              <CaretLeftIcon />
            </IconButton>
            <h1>
              <span className="series-name">{current.name}</span>
              <span className="volumes-name">{t('全部分卷', 'All Chapters')}</span>
            </h1>
            <div className="tools">
              {!empty && (
                <div className="tablet-actions">
                  <Button variant="ghost" onClick={() => setSelected([])}>
                    {select}
                  </Button>
                  {importAction}
                </div>
              )}
              <IconButton label={t('分卷布局', 'Volume layout')} onClick={() => setPanel('layout')}>
                <LayoutIcon />
              </IconButton>
              {options}
            </div>
          </>
        ) : (
          <>
            <Install />
            <div className="tools">
              {importAction}
              <IconButton label={t('本地存储', 'Local storage')} onClick={() => setPanel('storage')}>
                <GearSixIcon />
              </IconButton>
            </div>
          </>
        )}
      </div>
      {empty ? (
        <div className="welcome">
          <img width="96" height="96" src="./logo.png" alt="" />
          <h1>{current?.name || t('欢迎使用' + appName, 'Welcome to ' + appName)}</h1>
          <p>
            {current
              ? t('请先添加这个系列的第一卷', 'Add the first volume to this series')
              : t('请先添加漫画', 'Add your first comic to get started')}
          </p>
          <Button variant="fill" onClick={add}>
            {importing}
          </Button>
        </div>
      ) : !current ? (
        <div className="home-content">
          <h1 className="sr-only">{appName}</h1>
          {!!recent.length && (
            <section inert={!!selected}>
              <h2 className="section-title">
                <button
                  onClick={() =>
                    recentRow.current?.scrollTo({
                      left: 0,
                      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
                    })
                  }
                >
                  {t('最近阅读', 'Recently Reading')}
                </button>
              </h2>
              <div className="recent" ref={recentRow}>
                {recent.map(({ series, book }) => (
                  <Tile
                    key={series.id}
                    className="record"
                    open={() => read(book.id)}
                    hold={() => historyMenu(series)}
                  >
                    <span className="record-square">
                      <RecordPicture book={book} />
                    </span>
                    <strong>{series.name}</strong>
                    <RecordLine book={book} seriesTitle={series.name} />
                  </Tile>
                ))}
              </div>
            </section>
          )}
          <section>
            <header className="section-title">
              <h2>{t('全部漫画', 'All Comics')}</h2>
              {!selected && (
                <Button variant="ghost" onClick={() => setSelected([])}>
                  {select}
                </Button>
              )}
            </header>
            <div className="series-grid">
              {groups.map(({ series, books, recent }) => (
                <Tile key={series.id} {...tileActions(series.id, () => enter(series.id))}>
                  <SeriesCover series={series} books={books} />
                  <strong className={books.length && !recent && books.every((b) => !b.page) ? 'unread' : ''}>
                    <span>{series.name}</span>
                  </strong>
                  <small>{bookCount(books.length)}</small>
                </Tile>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="detail-content">
          {!selected && (
            <DetailCard
              series={current}
              books={books}
              recent={record}
              read={read}
              locate={() =>
                grid.current
                  ?.querySelector('.highlight')
                  ?.scrollIntoView({
                    block: 'center',
                    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
                  })
              }
              history={() => historyMenu(current)}
            />
          )}
          <section className="volumes">
            <div className="detail-head">
              {!selected && (
                <Button variant="ghost" onClick={() => setSelected([])}>
                  {select}
                </Button>
              )}
              <span>{bookCount(books.length)}</span>
              {!selected && importAction}
            </div>
            <div ref={grid} className={'volume-grid ' + mode}>
              {books.map((b) => (
                <Tile
                  key={b.id}
                  className={b === record ? 'highlight' : ''}
                  {...tileActions(b.id, () => read(b.id))}
                >
                  <VolumeContents book={b} mode={mode} />
                </Tile>
              ))}
            </div>
          </section>
        </div>
      )}
      {selected && (
        <div className="selection-bar">
          {canMove && (
            <Button variant="light" size="lg" disabled={!chosenBooks.length} onClick={() => setPanel('move')}>
              <FolderSimplePlusIcon />
              {t('移动到', 'Move to')}
            </Button>
          )}
          <Button
            variant="ghost"
            size="lg"
            disabled={!selected.length}
            className="danger"
            onClick={() => setPanel('remove')}
          >
            <TrashIcon />
            {remove}
          </Button>
        </div>
      )}
      {current && panel === 'layout' && (
        <Sheet variant="menu" title={t('分卷布局', 'Volume layout')} close={close}>
          <div className="group">
            {modes.map(([id, label, Icon]) => (
              <button
                key={id}
                aria-pressed={mode === id}
                onClick={() => {
                  setMode(id);
                  try {
                    localStorage.setItem(modeKey, id);
                  } catch {}
                  close();
                }}
              >
                <Icon />
                {label}
                {mode === id && <CheckIcon />}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {current && panel === 'menu' && (
        <Sheet variant="menu" title={current.name} close={close}>
          <div className="group">
            <button onClick={() => setPanel('edit')}>
              <PencilSimpleIcon />
              {edit}
            </button>
            {books.length > 1 && (
              <button onClick={() => setPanel('order')}>
                <ListNumbersIcon />
                {order}
              </button>
            )}
            {record && (
              <button onClick={() => historyMenu(current)}>
                <XCircleIcon />
                {historyLabel}
              </button>
            )}
            <button onClick={() => setPanel('dissolve')} className="danger">
              <FolderSimpleMinusIcon />
              {dissolve}
            </button>
          </div>
        </Sheet>
      )}
      {panel === 'history' && history && (
        <Confirm
          title={historyLabel}
          detail={t(
            '移除「' + history.name + '」的最近阅读记录，保留各卷阅读进度。',
            'Hide “' + history.name + '” from recently read. Each volume keeps its position.',
          )}
          action={t('移除', 'Remove')}
          execute={() => db.removeHistory(history.id)}
          {...actions}
        />
      )}
      {panel === 'storage' && <StorageSheet library={library} close={close} />}
      {(panel === 'import' || panel === 'move') && (
        <Destination
          all={library.series.filter((s) => panel !== 'move' || !selected?.includes(s.id))}
          current={current}
          files={panel === 'import' ? files : undefined}
          ids={chosenBooks}
          {...actions}
        />
      )}
      {current && panel === 'edit' && <EditSeries series={current} books={books} {...actions} />}
      {current && panel === 'order' && <Reorder series={current} books={books} {...actions} />}
      {current && panel === 'dissolve' && (
        <Confirm
          title={dissolve}
          detail={t(
            '每卷会单独建成一个系列，保留原书、分卷封面和阅读进度。',
            'Each volume becomes its own series, keeping the book, cover and reading progress.',
          )}
          execute={() => db.dissolve(current.id)}
          action={dissolve}
          close={close}
          finish={back}
        />
      )}
      {panel === 'remove' && selected && (
        <Confirm
          title={
            current
              ? t('删除所选的 ' + selected.length + ' 卷？', 'Delete selected volumes?')
              : t('删除所选的 ' + selected.length + ' 个系列？', 'Delete selected series?')
          }
          detail={
            current
              ? t(
                  '所选漫画和阅读记录都会从本机删除。此操作无法撤销。',
                  'This permanently deletes the selected books and their reading progress from this device.',
                )
              : t(
                  '将删除所选系列中的全部 ' + chosenBooks.length + ' 卷及其阅读记录。此操作无法撤销。',
                  'All ' + chosenBooks.length + ' volumes and their reading progress will be permanently deleted.',
                )
          }
          action={remove}
          execute={() => db.remove(current ? chosenBooks : [], current ? [] : selected)}
          {...actions}
        />
      )}
      <Notice message={message} />
    </main>
  );
}
