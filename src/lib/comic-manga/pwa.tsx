import { useEffect, useState } from 'react';
import { Button } from '@aaronxu-lab/aaron-ui';
import { CheckCircleIcon, DeviceMobileIcon, WifiSlashIcon } from '@phosphor-icons/react';
import { bytes, type Library } from './core.ts';
import { clearPreviews, previewBytes } from './db.ts';
import { Sheet, t } from './ui.tsx';

const installLabel = t('安装应用', 'Install app');
const samsung = /SamsungBrowser/i.test(navigator.userAgent);
const apple =
  /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone =
  matchMedia('(display-mode: standalone)').matches ||
  Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
export const showIOSWarning = apple && !standalone;
type InstallPrompt = Event & { prompt(): Promise<unknown> };
let promptEvent: InstallPrompt | undefined;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  promptEvent = event as InstallPrompt;
});

export function Install() {
  const [installed, setInstalled] = useState(standalone);
  const [help, show] = useState(false);
  useEffect(() => {
    function onInstall() {
      setInstalled(true);
      show(false);
      promptEvent = undefined;
    }
    window.addEventListener('appinstalled', onInstall);
    return () => window.removeEventListener('appinstalled', onInstall);
  }, []);
  if (installed) return null;
  async function install() {
    if (samsung || !promptEvent) {
      show(true);
      return;
    }
    const prompt = promptEvent;
    promptEvent = undefined;
    try {
      await prompt.prompt();
    } catch {
      show(true);
    }
  }
  return (
    <>
      <Button variant="light" className="install" onClick={install}>
        <DeviceMobileIcon />
        {installLabel}
      </Button>
      {help && (
        <Sheet title={installLabel} close={() => show(false)}>
          {samsung && (
            <p>
              {t(
                '三星浏览器安装 WebAPK 时可能触发 Android 安全警告。建议用最新版 Chrome 打开本页安装。',
                'Samsung Internet may show an Android security warning when installing a WebAPK. Use the latest Chrome to install instead.',
              )}
            </p>
          )}
          <ol>
            <li>
              {apple
                ? t(
                    '在 Safari 中打开本页，轻点「分享」。如果没看到，先打开地址栏菜单。',
                    'In Safari, tap Share. If it’s hidden, open the address bar menu first.',
                  )
                : t(
                    '在 Chrome 中打开本页，轻点右上角菜单。',
                    'Open this page in Chrome and tap the menu at the top right.',
                  )}
            </li>
            <li>
              {apple
                ? t(
                    '选择「添加到主屏幕」。如果没看到，轻点「查看更多」。',
                    'Choose “Add to Home Screen”. If needed, tap “View More” first.',
                  )
                : t('选择「添加到主屏幕」或「安装应用」。', 'Choose “Add to Home Screen” or “Install app”.')}
            </li>
            <li>
              {t(
                '确认添加，从主屏幕打开漫漫书架后再导入漫画。',
                'Confirm, then open Comic&Manga from your home screen before importing books.',
              )}
            </li>
          </ol>
          <p className="note">
            {t(
              '书架只保存在当前浏览器或已安装的应用中。两者可能不共享数据。',
              'The browser and installed app may keep separate local shelves.',
            )}
          </p>
        </Sheet>
      )}
    </>
  );
}

export function StorageSheet({ library, close }: { library: Library; close: () => void }) {
  const [cache, setCache] = useState<number>();
  const [available, setAvailable] = useState<number>();
  const [offline, setOffline] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => {
    previewBytes()
      .then(setCache)
      .catch(() => setStatus(t('无法读取缓存', 'Unable to read cache')));
    navigator.storage
      ?.estimate?.()
      .then(({ quota, usage }) => {
        if (quota !== undefined && usage !== undefined) setAvailable(Math.max(0, quota - usage));
      })
      .catch(() => {});
    navigator.serviceWorker
      ?.getRegistration()
      .then((reg) => setOffline(!!reg?.active))
      .catch(() => {});
  }, []);
  const used =
    library.books.reduce((n, book) => n + book.size + book.cover.size, 0) +
    library.series.reduce((n, series) => n + (series.cover?.size || 0), 0);
  async function clear() {
    try {
      await clearPreviews();
      if (available !== undefined) setAvailable(available + (cache || 0));
      setCache(0);
      setStatus(t('预览缓存已清理', 'Preview cache cleared'));
    } catch {
      setStatus(t('清理失败，请重试', 'Unable to clear cache. Please retry.'));
    }
  }
  return (
    <Sheet title={t('本地存储', 'Local storage')} close={close}>
      <div className="storage-amount">{bytes(used)}</div>
      <p className="note">{t('漫画原件及封面', 'Original books and covers')}</p>
      <div className="group">
        {available !== undefined && (
          <div className="line">
            {t('预计可用空间', 'Estimated space available')}
            <span>{bytes(available)}</span>
          </div>
        )}
        <div className="line">
          {t('预览缓存', 'Preview cache')}
          <span>{cache === undefined ? '…' : bytes(cache)}</span>
        </div>
        <div className="line">
          {t('离线启动', 'Offline launch')}
          <span>
            {offline ? (
              <>
                <CheckCircleIcon />
                {t('已就绪', 'Ready')}
              </>
            ) : (
              <>
                <WifiSlashIcon />
                {t('未就绪', 'Not ready')}
              </>
            )}
          </span>
        </div>
      </div>
      <p className="note">
        {t(
          '漫画和阅读进度只保存在此设备。清除网站数据或系统回收空间时可能丢失，请保留原始 EPUB。',
          'Books and progress stay on this device. Keep your original EPUBs in case site data is cleared or storage is reclaimed.',
        )}
      </p>
      <Button variant="light" size="lg" disabled={!cache} onClick={clear}>
        {t('清理预览缓存', 'Clear preview cache')}
      </Button>
      <p className="note" role="status">
        {status ||
          t(
            '只清理阅读器的缩略图，保留漫画、封面和阅读进度。',
            'Clears reader thumbnails only. Books, covers and progress are kept.',
          )}
      </p>
    </Sheet>
  );
}
