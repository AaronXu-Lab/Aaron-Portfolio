import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Spinner } from '@aaronxu-lab/aaron-ui';
import '@aaronxu-lab/aaron-ui/styles.css';
import { Shelf } from './shelf.tsx';
import { Reader } from './reader.tsx';
import { library, recover } from './db.ts';
import { volumes, type Library } from './core.ts';
import { t } from './ui.tsx';
import './style.css';
import './shelf.css';
import './reader.css';

function App() {
  const [data, setData] = useState<Library>();
  const [error, setError] = useState(false);
  const [route, setRoute] = useState(location.hash);
  async function reload() {
    try {
      setData(await library());
      setError(false);
    } catch {
      setError(true);
    }
  }
  function navigate(hash: string, replace = false) {
    if (replace) history.replaceState(history.state, '', hash || location.pathname);
    else history.pushState({ comic: true }, '', hash);
    setRoute(hash);
  }
  function back() {
    if (history.state?.comic) history.back();
    else {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      const parent = data?.books.find((book) => location.hash === '#read/' + book.id)?.series;
      navigate(parent ? '#series/' + parent : '', true);
      void reload();
    }
  }
  useEffect(() => {
    function restore() {
      if (!location.hash.startsWith('#read/') && document.fullscreenElement)
        void document.exitFullscreen().catch(() => {});
      setRoute(location.hash);
      void reload();
    }
    function resume(event: PageTransitionEvent) {
      if (event.persisted) restore();
    }
    window.addEventListener('popstate', restore);
    window.addEventListener('pageshow', resume);
    void reload();
    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener('pageshow', resume);
    };
  }, []);
  if (error)
    return (
      <div className="loading">
        <p role="alert">
          {t(
            '无法访问本地书架。请允许浏览器存储网站数据。',
            'Cannot access your shelf. Allow site storage in your browser.',
          )}
        </p>
        <Button variant="fill" onClick={reload}>
          {t('重试', 'Retry')}
        </Button>
      </div>
    );
  if (!data)
    return (
      <div className="loading">
        <Spinner label={t('正在打开书架', 'Opening shelf')} />
      </div>
    );
  const book = data.books.find((b) => route === '#read/' + b.id);
  if (book) {
    const series = data.series.find((s) => s.id === book.series);
    const ordered = series ? volumes(data, series) : [];

    return (
      <Reader
        key={book.id}
        book={book}
        series={series}
        ordered={ordered}
        back={back}
        switchVolume={async (id) => {
          // A volume may have been read earlier in this session. Restore its latest position.
          await reload();
          if (location.hash === route) navigate('#read/' + id, true);
        }}
      />
    );
  }
  const current = data.series.find((s) => route === '#series/' + s.id);
  return (
    <Shelf
      key={current?.id || 'home'}
      current={current}
      library={data}
      reload={reload}
      read={(id) => {
        // A recent record opens the book directly but leaves its series on the back stack.
        const parent = data.books.find((book) => book.id === id)?.series;
        if (!current && parent) navigate('#series/' + parent);
        navigate('#read/' + id);
      }}
      enter={(id) => navigate('#series/' + id)}
      back={back}
    />
  );
}

void recover().catch(() => {});
createRoot(document.getElementById('app')!).render(<App />);
if ('serviceWorker' in navigator)
  void navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
