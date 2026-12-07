import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useApi, type UsageData } from './api';
import { About } from './pages/About';
import { Evidence } from './pages/Evidence';
import { Judge } from './pages/Judge';
import { Live } from './pages/Live';
import { Pool } from './pages/Pool';
import { Radar } from './pages/Radar';
import { Watchlist } from './pages/Watchlist';
import './style.css';
import mark from './assets/syra-mark.png';
import { Brand } from './Logo';
import { Home } from './pages/Home';
import { ReceiptProvider } from './ui';

const NAV = [
  ['#/radar', 'Radar'],
  ['#/live', 'Live'],
  ['#/watchlist', 'Watchlist'],
  ['#/evidence', 'Evidence'],
  ['#/about', 'Method'],
] as const;

function useHash(): string {
  const [hash, setHash] = useState(location.hash || '#/');
  useEffect(() => {
    const on = () => {
      setHash(location.hash || '#/');
      scrollTo(0, 0);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return hash;
}

function Clock({ usage }: { usage: UsageData | null }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const label =
    usage &&
    (usage.mode === 'recorded' ? 'RECORDED session' : usage.mode === 'keyed' ? 'LIVE, CMC key' : 'LIVE, keyless');
  return (
    <div className="num text-right text-[12px] leading-tight text-faint">
      {label && (
        <div className="flex items-center justify-end gap-2 text-ink">
          {usage?.mode !== 'recorded' && <span className="live-dot" aria-hidden="true" />}
          {label}
        </div>
      )}
      <div className="mt-0.5">
        <span className="hidden sm:inline">{now.toISOString().slice(0, 10)} </span>
        {now.toISOString().slice(11, 19)} UTC
      </div>
    </div>
  );
}

function Banner({ usage }: { usage: UsageData | null }) {
  if (!usage) return null;
  if (usage.mode === 'recorded') {
    return (
      <p className="border-b border-line bg-panel px-5 py-2 text-center text-[13px] text-soft">
        Offline demo. These are real CMC responses recorded at {usage.asOf.slice(0, 19).replace('T', ' ')} UTC, not live
        data.
      </p>
    );
  }
  if (usage.retired) {
    return (
      <p className="border-b border-line bg-panel px-5 py-2 text-center text-[13px] text-warn">
        The hackathon CMC key went back to Basic, so Tidewatch now reads CMC's keyless API. Same pools, rules and
        receipts; no WebSocket, no new or trending lists, and fewer pools checked in depth.
      </p>
    );
  }
  if (usage.degraded) {
    return (
      <p className="border-b border-line bg-panel px-5 py-2 text-center text-[13px] text-bad">
        The CMC key stopped working ({usage.degraded.reason}). Running keyless.
      </p>
    );
  }
  // The meme list only adds a context tag, so its 403 is a note, not a fault.
  const blocked = usage.blocked.filter((item) => item.endpoint !== 'meme');
  if (blocked.length) {
    return (
      <p className="border-b border-line bg-panel px-5 py-2 text-center text-[13px] text-soft">
        CMC refused: {blocked.map((item) => `${item.endpoint} (${item.reason})`).join(', ')}. Running without.
      </p>
    );
  }
  return null;
}

function App() {
  const hash = useHash();
  const { data: usage } = useApi<UsageData>('/api/usage', 15_000);
  const poolMatch = /^#\/pool\/([^/?]+)/.exec(hash);
  const page = poolMatch ? (
    <Pool key={poolMatch[1]} address={decodeURIComponent(poolMatch[1] as string)} />
  ) : hash === '#/live' ? (
    <Live />
  ) : hash === '#/watchlist' ? (
    <Watchlist />
  ) : hash === '#/evidence' ? (
    <Evidence />
  ) : hash === '#/judge' ? (
    <Judge />
  ) : hash === '#/about' ? (
    <About />
  ) : hash === '#/radar' ? (
    <Radar />
  ) : (
    <Home />
  );
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
      >
        Skip to content
      </a>
      <header className="z-20 border-b border-line bg-bg/95 backdrop-blur-sm md:sticky md:top-0">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3">
          <a href="#/" aria-label="Tidewatch by Syra, home">
            <Brand />
          </a>
          <nav
            className="order-last -mx-2 flex w-full overflow-x-auto md:order-none md:mx-0 md:w-auto md:flex-1"
            aria-label="Main"
          >
            {NAV.map(([href, label]) => {
              const active = hash === href || (href === '#/radar' && poolMatch !== null);
              return (
                <a
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-full px-2.5 py-2 sm:px-3.5 ${active ? 'bg-raised text-ink' : 'text-soft hover:text-ink'}`}
                >
                  {label}
                </a>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-4">
            <Clock usage={usage} />
            <a
              href="#/radar"
              className="hidden rounded-full bg-accent px-4 py-2 font-medium text-on-accent hover:bg-[#ff7240] sm:block"
            >
              Open the radar
            </a>
          </div>
        </div>
      </header>
      <Banner usage={usage} />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1280px] flex-1 px-5 py-8 outline-none">
        {page}
      </main>
      <footer className="mt-10 border-t border-line">
        <div className="mx-auto grid max-w-[1280px] gap-8 px-5 py-10 md:grid-cols-[1fr_auto] md:items-end">
          <div className="flex items-center gap-4">
            <img src={mark} alt="Syra" width="64" height="64" />
            <div>
              <p className="note mb-1">// tidewatch is created by</p>
              <p className="display text-3xl">
                <a href="https://syraa.fun" target="_blank" rel="noreferrer" className="hover:text-accent">
                  Syra
                </a>
              </p>
              <p className="mt-1 text-soft">Machine Money for Agents. Data from the CoinMarketCap API.</p>
            </div>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-soft">
            {(
              [
                ['https://syraa.fun', 'syraa.fun'],
                ['https://github.com/ikhwanhsn/syra-cmc-lp-radar', 'Source code'],
                ['/openapi.json', 'OpenAPI'],
                ['/llms.txt', 'llms.txt'],
              ] as const
            ).map(([href, label]) => (
              <li key={href}>
                <a
                  className="underline decoration-line underline-offset-4 hover:text-ink"
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex max-w-[1280px] flex-wrap justify-between gap-3 px-5 py-4 text-[13px] text-faint">
            <span>Not financial advice. Heuristics from a small, survivor-biased sample.</span>
            {usage && (
              <span className="num text-[12px]">
                {usage.mode === 'keyed'
                  ? `CMC credits today ${usage.usage.total.toFixed(1)} of ${usage.usage.cap}, WebSocket ${usage.usage.wsCredits.toFixed(1)} of ${usage.usage.wsCap}`
                  : `CMC calls today ${usage.usage.keylessCalls}, credit_count reported ${usage.usage.keylessReported} (not billed)`}
              </span>
            )}
            <span>Data: CoinMarketCap API</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <ReceiptProvider>
      <App />
    </ReceiptProvider>
  </StrictMode>,
);
