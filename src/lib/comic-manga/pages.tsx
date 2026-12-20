import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Spinner } from '@aaronxu-lab/aaron-ui';
import { ImageBrokenIcon } from '@phosphor-icons/react';
import { volumeTitle, type Book, type StripPosition } from './core.ts';
import type { Volume } from './images.ts';
import { pageLabel, Picture, t } from './ui.tsx';

type ImageProps = {
  volume: Volume;
  index: number;
  preview?: boolean;
  onSize?: (image: HTMLImageElement) => void;
};

export function PageImage({ volume, index, preview, onSize }: ImageProps) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let src = '';
    const task = preview ? volume.preview(index, controller.signal) : volume.page(index);
    task
      .then((blob) => {
        if (!controller.signal.aborted) {
          src = URL.createObjectURL(blob);
          setUrl(src);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => {
      controller.abort();
      if (src) URL.revokeObjectURL(src);
    };
  }, [volume, index, preview, attempt]);
  if (error)
    return preview ? (
      <ImageBrokenIcon />
    ) : (
      <button
        className="retry"
        onClick={(e) => {
          e.stopPropagation();
          setError(false);
          setUrl('');
          retry((n) => n + 1);
        }}
      >
        <ImageBrokenIcon />
        {t('加载失败，点此重试', 'Page unavailable. Tap to retry.')}
      </button>
    );
  return url ? (
    <img
      src={url}
      draggable={false}
      alt={preview ? '' : pageLabel(index)}
      onError={() => setError(true)}
      onLoad={(e) => onSize?.(e.currentTarget)}
    />
  ) : preview ? null : (
    <Spinner label={t('加载中', 'Loading')} />
  );
}

type StripProps = {
  previous?: Book;
  next?: Book;
  switchVolume: (id: string) => void;
  volume: Volume;
  count: number;
  target: StripPosition;
  onPage: (page: number) => void;
  remember: (position: StripPosition) => void;
};

export function Strip({ volume, count, target, onPage, remember, previous, next, switchVolume }: StripProps) {
  const strip = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(new Set([target.index]));
  const current = useRef(target.index);
  const change = useRef(onPage);
  change.current = onPage;
  const save = useRef(remember);
  save.current = remember;

  useLayoutEffect(() => {
    const viewport = strip.current!.parentElement!;
    const root = strip.current!;
    const blocks = root.querySelectorAll<HTMLElement>('.page');
    const observer = new IntersectionObserver(
      (entries) => {
        setVisible((before) => {
          const after = new Set(before);
          for (const e of entries) {
            const i = Number((e.target as HTMLElement).dataset.index);
            if (e.isIntersecting) after.add(i);
            else after.delete(i);
          }
          return after;
        });
      },
      { root: viewport, rootMargin: '85% 0px' },
    );
    for (const block of blocks) observer.observe(block);
    let timer = 0;
    function pageAt(y: number) {
      let lo = 0,
        hi = blocks.length - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if ((blocks[mid] as HTMLElement).offsetTop <= y) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    }
    function anchor() {
      const y = Math.max(0, viewport.scrollTop);
      const index = pageAt(y);
      const block = blocks[index] as HTMLElement;
      return {
        index,
        atEnd: viewport.scrollTop > 0 && viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - 1,
        offset: Math.max(0, (y - block.offsetTop) / block.offsetHeight),
        ratio: block.offsetWidth / block.offsetHeight,
      };
    }
    let position = anchor();
    function flush() {
      if (!timer) return;
      clearTimeout(timer);
      timer = 0;
      save.current(position);
    }
    function scroll() {
      const atEnd =
        viewport.scrollTop > 0 && viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - 1;
      const page = atEnd ? count - 1 : pageAt(viewport.scrollTop + viewport.clientHeight * 0.35);
      if (current.current !== page) {
        current.current = page;
        change.current(page);
      }
      // The top edge may be partway through a tall strip, even if the page number hasn't changed.
      position = anchor();
      clearTimeout(timer);
      timer = window.setTimeout(flush, 220);
    }
    let width = viewport.clientWidth;
    const resize = new ResizeObserver(() => {
      if (width !== viewport.clientWidth) {
        width = viewport.clientWidth;
        const block = blocks[position.index] as HTMLElement;
        viewport.scrollTop = position.atEnd
          ? viewport.scrollHeight
          : block.offsetTop + position.offset * block.offsetHeight;
      }
    });
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    resize.observe(viewport);
    viewport.addEventListener('scroll', scroll, { passive: true });
    return () => {
      flush();
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush);
      viewport.removeEventListener('scroll', scroll);
      resize.disconnect();
      observer.disconnect();
    };
  }, [count]);

  useLayoutEffect(() => {
    current.current = target.index;
    const block = strip.current!.querySelector<HTMLElement>('[data-index="' + target.index + '"]')!;
    if (target.ratio) block.style.aspectRatio = String(target.ratio);
    const viewport = strip.current!.parentElement!;
    viewport.scrollTop = target.atEnd
      ? viewport.scrollHeight
      : block.offsetTop + (target.offset || 0) * block.offsetHeight;
  }, [target]);

  function measure(image: HTMLImageElement) {
    const block = image.parentElement!;
    const viewport = strip.current!.parentElement!;
    const pinned =
      viewport.scrollTop > 0 && viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - 1;
    const before = block.offsetHeight;
    const above = block.offsetTop + before <= viewport.scrollTop + 1;
    block.style.aspectRatio = image.naturalWidth + '/' + image.naturalHeight;
    // The actual height often differs from the placeholder. Anchor the page being read.
    if (pinned) viewport.scrollTop = viewport.scrollHeight;
    else if (above) viewport.scrollTop += block.offsetHeight - before;
  }

  return (
    <div ref={strip} className="strip">
      {previous && (
        <button className="strip-boundary before" onClick={() => switchVolume(previous.id)}>
          <Picture blob={previous.cover} />
          <span>
            {t('上一卷', 'Previous volume')}
            <strong>{volumeTitle(previous.name)}</strong>
          </span>
        </button>
      )}
      {Array.from({ length: count }, (_, i) => (
        <div className="page" data-index={i} key={i}>
          {visible.has(i) && <PageImage volume={volume} index={i} onSize={measure} />}
        </div>
      ))}
      {next && (
        <button className="strip-boundary after" onClick={() => switchVolume(next.id)}>
          <Picture blob={next.cover} />
          <span>
            {t('下一卷', 'Next volume')}
            <strong>{volumeTitle(next.name)}</strong>
          </span>
        </button>
      )}
    </div>
  );
}
