import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@aaronxu-lab/aaron-ui';
import { XIcon } from '@phosphor-icons/react';

export const zh = document.documentElement.lang === 'zh-CN';
export const t = (cn: string, en: string) => (zh ? cn : en);
export const appName = document.title;
export const done = t('完成', 'Done');
export const cancel = t('取消', 'Cancel');
export const importing = t('导入 EPUB', 'Import EPUB');
export const pageLabel = (page: number) => t('第 ' + (page + 1) + ' 页', 'Page ' + (page + 1));
export const bookCount = (n: number) => t(n + ' 卷', n + (n === 1 ? ' volume' : ' volumes'));

export function problem(err: unknown) {
  if (err instanceof Error) {
    if (err.name === 'QuotaExceededError')
      return t('存储空间不足，请释放空间后重试。', 'Not enough space. Free up storage and try again.');
    if (err.message === 'encrypted') return t('不支持加密的 EPUB。', 'Encrypted EPUBs are not supported.');
    if (err.message === 'no-images')
      return t('没有找到漫画图片，请选择图片型 EPUB。', 'No comic pages found. Choose an image-based EPUB.');
    if (err.message === 'limit')
      return t('文件内的图片过大或页面过多。', 'This book has oversized images or too many pages.');
  }
  return t('无法保存，请检查设备存储空间后重试。', 'Unable to save. Check device storage and try again.');
}

export function Picture({ blob, alt = '', ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { blob: Blob }) {
  const ref = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    const image = ref.current!;
    const url = URL.createObjectURL(blob);
    image.src = url;
    return () => {
      // Detach the old source before WebKit resolves any queued lazy image requests.
      image.removeAttribute('src');
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    };
  }, [blob]);
  return <img ref={ref} draggable={false} alt={alt} {...props} />;
}

export function IconButton({
  label,
  children,
  ...props
}: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="lg"
      aria-label={label}
      title={label}
      className="icon-btn"
      {...props}
    >
      {children}
    </Button>
  );
}

export function Sheet({
  title,
  close,
  children,
  footer,
  variant = 'sheet',
}: {
  title: string;
  close?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  variant?: 'sheet' | 'panel' | 'menu' | 'alert' | 'chapters';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const label = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector('h2')?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={'sheet ' + variant + '-dialog'}
      aria-labelledby={label}
      onCancel={(event) => {
        event.preventDefault();
        close?.();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close?.();
      }}
    >
      <div className="sheet-content">
        <header>
          <h2 tabIndex={-1} id={label}>
            {title}
          </h2>
          {close && (
            <IconButton label={t('关闭', 'Close')} onClick={close}>
              <XIcon />
            </IconButton>
          )}
        </header>
        <div className="sheet-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>
  );
}

export function Notice({ message }: { message: string }) {
  return message ? (
    <div className="notice" role="status">
      {message}
    </div>
  ) : null;
}

export function useNotice() {
  const [message, set] = useState('');
  const timer = useRef<number>(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    message,
    notify(text: string) {
      clearTimeout(timer.current);
      set(text);
      timer.current = window.setTimeout(() => set(''), 3000);
    },
  };
}
