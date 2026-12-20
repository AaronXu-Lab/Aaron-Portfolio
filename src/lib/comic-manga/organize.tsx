import { useEffect, useRef, useState } from 'react';
import { Button, Input } from '@aaronxu-lab/aaron-ui';
import { ArrowDownIcon, ArrowUpIcon, ImageIcon, CheckIcon, FileIcon, CaretDownIcon } from '@phosphor-icons/react';
import { bytes, localId, proposedName, type Book, type Series } from './core.ts';
import { importBook, thumbnail } from './images.ts';
import * as db from './db.ts';
import { showIOSWarning } from './pwa.tsx';
import { done, cancel, importing, IconButton, Picture, problem, Sheet, t } from './ui.tsx';

const seriesName = t('系列名称', 'Series name');
const separate = t('每卷单独建系列', 'One series per volume');
const newSeries = t('新建系列', 'New series');
const save = t('保存', 'Save');
const move = t('移动到', 'Move to');
const stop = t('停止导入', 'Stop importing');

type Actions = { close: () => void; finish: (message?: string) => void };

function importFailure(err: unknown) {
  if (
    err instanceof Error &&
    (err.name === 'QuotaExceededError' || ['limit', 'encrypted', 'no-images'].includes(err.message))
  )
    return problem(err);
  return t('无法读取，请确认是完整、未加密的图片型 EPUB。', 'Choose a complete, unencrypted image-based EPUB.');
}

export function Destination({
  files,
  ids,
  all,
  current,
  close,
  finish,
}: Actions & {
  files?: File[];
  ids: string[];
  all: Series[];
  current?: Series;
}) {
  const proposal = proposedName(files ?? []);
  const matches = files && files.length > 1 ? all.filter((group) => group.name === proposal) : [];
  const [target, setTarget] = useState(
    files && current ? current.id : matches.length === 1 ? matches[0].id : 'new',
  );
  const [name, setName] = useState(proposal);
  const [fraction, setFraction] = useState(0);
  const [index, setIndex] = useState(-1);
  const [failures, setFailures] = useState<string[]>([]);
  const [error, setError] = useState('');
  const controller = useRef(new AbortController());
  useEffect(() => () => controller.current.abort(), []);
  const working = index !== -1;
  const total = files?.length ?? ids.length;
  const [completed, setCompleted] = useState(0);
  const canSave = target === 'new' ? !!name.trim() : files || target !== (current?.id || '');

  async function submit() {
    if (working || !canSave) return;
    const create =
      target === 'new'
        ? {
            id: localId(),
            name: name.trim(),
            created: Date.now(),
            ...(files?.length === 1 && name.trim() === proposal ? { solo: true } : {}),
          }
        : undefined;
    const seriesId = create?.id || target || null;
    setIndex(0);
    if (!files) {
      try {
        await db.moveBooks(ids, seriesId, create);
        finish(t('已移动', 'Books moved'));
      } catch (err) {
        setError(problem(err));
        setIndex(-1);
      }
      return;
    }
    // Import one volume at a time. Completed volumes survive a cancellation or a failed sibling.
    void navigator.storage?.persist?.().catch(() => {});
    const errors: string[] = [];
    const { signal } = controller.current;
    let count = 0;
    for (const [i, file] of files.entries()) {
      if (signal.aborted) break;
      setIndex(i);
      setFraction(0);
      try {
        await importBook(file, seriesId, count === 0 ? create : undefined, signal, setFraction);
        count++;
      } catch (err) {
        if (signal.aborted) break;
        errors.push(file.name + ' · ' + importFailure(err));
        if (err instanceof Error && err.name === 'QuotaExceededError') break;
      }
    }
    setCompleted(count);
    if (errors.length) {
      setFailures(errors);
      return;
    }
    finish(
      signal.aborted
        ? t('已停止，已导入 ' + count + ' 卷', 'Stopped. Imported ' + count)
        : t('已导入 ' + count + ' 卷', 'Imported ' + count),
    );
  }
  if (failures.length)
    return (
      <Sheet
        title={t('已导入 ' + completed + ' / ' + total + ' 卷', 'Imported ' + completed + ' of ' + total)}
        close={() => finish()}
        footer={
          <Button variant="fill" size="lg" onClick={() => finish()}>
            {done}
          </Button>
        }
      >
        {failures.map((item, i) => (
          <p role="alert" key={i}>
            {item}
          </p>
        ))}
      </Sheet>
    );
  if (working && files)
    return (
      <Sheet
        title={t('正在导入', 'Importing') + ' ' + (index + 1) + ' / ' + total}
        footer={
          <Button size="lg" variant="light" onClick={() => controller.current.abort()}>
            {stop}
          </Button>
        }
      >
        <p>{files[index].name}</p>
        <progress value={(index + fraction) / total || undefined} max={1} />
        <p className="note">
          {t(
            '请保持应用打开。停止后，已导入的漫画会保留在书架上。',
            'Keep the app open. Stopping keeps all completed imports.',
          )}
        </p>
      </Sheet>
    );
  return (
    <Sheet
      title={files ? importing : move}
      close={working ? undefined : close}
      footer={
        <Button size="lg" variant="fill" disabled={!canSave || working} onClick={submit}>
          {files ? t('导入书架', 'Add to shelf') : t('移动', 'Move')}
        </Button>
      }
    >
      {files && (
        <div className="file-summary">
          <FileIcon size={32} />
          <div>
            <strong>{total === 1 ? files[0].name : t(total + ' 个 EPUB 文件', total + ' EPUB files')}</strong>
            <small>{bytes(files.reduce((n, file) => n + file.size, 0))}</small>
          </div>
        </div>
      )}
      <label className="select">
        <select
          aria-label={t('存放位置', 'Destination')}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          <option value="new">{newSeries}</option>
          {(!files || files.length > 1) && <option value="">{separate}</option>}
          {all.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <CaretDownIcon />
      </label>
      {target === 'new' && (
        <Input
          aria-label={seriesName}
          placeholder={seriesName}
          value={name}
          onValueChange={setName}
          controlSize="lg"
          maxLength={100}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) void submit();
          }}
        />
      )}
      {files && (
        <p className="note">
          {showIOSWarning
            ? t(
                '浏览器和主屏幕应用可能不共享书架。准备安装的话，请先安装，再从主屏幕打开并导入。请保留原文件。',
                'Safari and the home screen app may use separate shelves. If you plan to install, open the app from your home screen before importing. Keep your originals.',
              )
            : t(
                '漫画只存于本机。请保留原文件，以免清除网站数据时丢失。',
                'Books are saved locally. Keep your originals in case site data is cleared.',
              )}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </Sheet>
  );
}

export function Confirm({
  title,
  detail,
  action,
  execute,
  close,
  finish,
}: Actions & {
  title: string;
  detail: string;
  action: string;
  execute: () => Promise<void>;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      await execute();
      finish();
    } catch (err) {
      setError(problem(err));
      setBusy(false);
    }
  }
  return (
    <Sheet
      variant="alert"
      title={title}
      close={busy ? undefined : close}
      footer={
        <>
          <Button variant="light" size="lg" disabled={busy} onClick={close}>
            {cancel}
          </Button>
          <Button variant="fill" size="lg" fillColor="destructive" disabled={busy} onClick={submit}>
            {action}
          </Button>
        </>
      }
    >
      <p>{detail}</p>
      {error && <p role="alert">{error}</p>}
    </Sheet>
  );
}

type SeriesProps = Actions & { series: Series; books: Book[] };

export function EditSeries({ series, books, finish, close }: SeriesProps) {
  const [cover, setCover] = useState(series.cover);
  const [name, setName] = useState(series.name);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  async function choose(file?: File) {
    if (!file) return;
    setLoading(true);
    try {
      setCover(await thumbnail(file));
      setError('');
    } catch {
      setError(t('无法读取此图片。', 'Unable to open this image.'));
    } finally {
      setLoading(false);
    }
  }
  async function submit() {
    try {
      await db.updateSeries(series.id, { name: name.trim(), cover });
      finish();
    } catch (err) {
      setError(problem(err));
    }
  }
  return (
    <Sheet
      title={t('编辑系列', 'Edit series')}
      close={close}
      footer={
        <Button size="lg" variant="fill" disabled={loading || !name.trim()} onClick={submit}>
          {save}
        </Button>
      }
    >
      <Input
        controlSize="lg"
        value={name}
        onValueChange={setName}
        maxLength={100}
        aria-label={seriesName}
        placeholder={seriesName}
      />
      <h3>{t('系列封面', 'Series cover')}</h3>
      <div className="cover-editor">
        <div className="cover">{(cover || books[0]) && <Picture blob={cover || books[0].cover} />}</div>
        <div>
          <input
            hidden
            type="file"
            accept="image/*"
            ref={fileInput}
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <Button variant="light" disabled={loading} onClick={() => fileInput.current?.click()}>
            <ImageIcon />
            {t('选择照片', 'Choose photo')}
          </Button>
          <Button variant="ghost" disabled={loading || !cover} onClick={() => setCover(undefined)}>
            {t('使用首卷封面', 'Use first volume')}
          </Button>
        </div>
      </div>
      {!!books.length && (
        <div className="choices">
          {books.map((b) => (
            <button
              key={b.id}
              className="cover"
              disabled={loading}
              onClick={() => setCover(b.cover)}
              aria-label={b.name}
            >
              <Picture blob={b.cover} loading="lazy" />
              {cover === b.cover && <CheckIcon weight="bold" />}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </Sheet>
  );
}

export function Reorder({ series, books, finish, close }: SeriesProps) {
  const [list, setList] = useState(books);
  const [error, setError] = useState('');
  function swap(i: number, j: number) {
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    setList(next);
  }
  async function submit(order?: string[]) {
    try {
      await db.updateSeries(series.id, { order });
      finish();
    } catch (err) {
      setError(problem(err));
    }
  }
  return (
    <Sheet
      title={t('分卷排序', 'Volume order')}
      close={close}
      footer={
        <>
          <Button size="lg" variant="light" onClick={() => submit()}>
            {t('按文件名', 'By filename')}
          </Button>
          <Button size="lg" variant="fill" onClick={() => submit(list.map((b) => b.id))}>
            {save}
          </Button>
        </>
      }
    >
      {error && <p role="alert">{error}</p>}
      <div className="group">
        {list.map((b, i) => (
          <div className="line order" key={b.id}>
            <Picture blob={b.cover} loading="lazy" />
            <strong>{b.name}</strong>
            <IconButton label={t('上移', 'Move up') + ' ' + b.name} disabled={!i} onClick={() => swap(i, i - 1)}>
              <ArrowUpIcon />
            </IconButton>
            <IconButton
              label={t('下移', 'Move down') + ' ' + b.name}
              disabled={i === list.length - 1}
              onClick={() => swap(i, i + 1)}
            >
              <ArrowDownIcon />
            </IconButton>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
