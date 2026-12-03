import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useApi, type UsageData } from './api';
import { About } from './pages/About';
import { Evidence } from './pages/Evidence';
import { Live } from './pages/Live';
import { Pool } from './pages/Pool';
import { Radar } from './pages/Radar';
import { Watchlist } from './pages/Watchlist';
import './style.css';
import { ReceiptProvider } from './ui';

const NAV = [
  ['#/', 'Radar'],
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
  return (
    <div className="text-right text-[12px] leading-tight text-faint">
      <div className="num">{now.toISOString().slice(0, 19).replace('T', ' ')} UTC</div>
      {usage && (
        <div>
          {usage.mode === 'recorded' ? 'RECORDED session' : usage.mode === 'keyed' ? 'LIVE, CMC key' : 'LIVE, keyless'}
        </div>
      )}
    </div>
  );
}

function Banner({ usage }: { usage: UsageData | null }) {
  if (!usage) return null;
  if (usage.mode === 'recorded') {
    return (
      <p className="border-b border-line bg-raised px-5 py-2 text-center text-[13px] text-soft">
        Offline demo. These are real CMC responses recorded at {usage.asOf.slice(0, 19).replace('T', ' ')} UTC, not live
        data.
      </p>
    );
  }
  if (usage.degraded) {
    return (
      <p className="border-b border-line bg-raised px-5 py-2 text-center text-[13px] text-bad">
        The CMC key stopped working ({usage.degraded.reason}). Running keyless.
      </p>
    );
  }
  if (usage.blocked.length) {
    return (
      <p className="border-b border-line bg-raised px-5 py-2 text-center text-[13px] text-soft">
        This CMC plan does not include: {usage.blocked.map((item) => item.endpoint).join(', ')}. Running without them.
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
  ) : hash === '#/about' ? (
    <About />
  ) : (
    <Radar />
  );
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-8 gap-y-2 px-5 py-3">
          <a href="#/" className="text-base font-semibold">
            Syra LP Radar
          </a>
          <nav
            className="order-last -mx-2 flex w-full flex-wrap sm:order-none sm:mx-0 sm:w-auto sm:flex-1"
            aria-label="Main"
          >
            {NAV.map(([href, label]) => {
              const active = hash === href || (href === '#/' && poolMatch !== null);
              return (
                <a
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={`border-b-2 px-2.5 py-1.5 ${active ? 'border-accent text-ink' : 'border-transparent text-soft hover:text-ink'}`}
                >
                  {label}
                </a>
              );
            })}
          </nav>
          <div className="ml-auto">
            <Clock usage={usage} />
          </div>
        </div>
      </header>
      <Banner usage={usage} />
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 py-6">{page}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1280px] flex-wrap justify-between gap-3 px-5 py-4 text-[13px] text-faint">
          <span>Not financial advice. Heuristics from a small, survivor-biased sample.</span>
          {usage && (
            <span className="num text-[12px]">
              {usage.mode === 'keyed'
                ? `CMC credits today ${usage.usage.total.toFixed(1)} of ${usage.usage.cap}, WebSocket ${usage.usage.wsCredits.toFixed(1)} of ${usage.usage.wsCap}`
                : `CMC calls today ${usage.usage.keylessCalls}, credit_count reported ${usage.usage.keylessReported} (not billed)`}
            </span>
          )}
          <span>
            Data: CoinMarketCap API. Built by{' '}
            <a className="underline underline-offset-4" href="https://syraa.fun" rel="noreferrer" target="_blank">
              Syra
            </a>
          </span>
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
