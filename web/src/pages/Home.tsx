import type { ReactNode } from 'react';
import { Kept } from '../Kept';
import { Mark } from '../Logo';
import { PoolField } from '../PoolField';
import { ROADMAP } from '../roadmap';
import { Headline, Thesis } from '../Thesis';
import { useApi, type MethodData, type RadarData, type UsageData } from '../api';
import { CopyLine, ago, registerReceipts, utc } from '../ui';

const REPO = 'https://github.com/ikhwanhsn/syra-cmc-lp-radar';

/** The front door. Every figure on it comes from this server's latest scan or usage counter. */
export function Home() {
  const { data: radar } = useApi<RadarData>('/api/radar?limit=300&receipts=compact', 30_000);
  const { data: usage } = useApi<UsageData>('/api/usage', 15_000);
  const { data: method } = useApi<MethodData>('/api/method');
  registerReceipts(radar?.receipts);
  const ready = radar?.ready ? radar : null;
  const recorded = usage?.mode === 'recorded';
  const kept = ready
    ? ['DATA_SUSPECT', 'RISK_BLOCK', 'FRENZY', 'TOO_THIN'].reduce((sum, name) => sum + (ready.counts[name] ?? 0), 0)
    : null;
  const stats: [string, string][] = [
    ['pools read', ready ? String(ready.stats.fetched) : '…'],
    ['checked in depth', ready ? String(ready.rows.filter((row) => row.enrichment).length) : '…'],
    ['kept out', kept === null ? '…' : String(kept)],
    [
      recorded ? 'recorded' : 'last scan',
      ready ? (recorded ? utc(ready.finishedAt).slice(0, 16) : ago(ready.finishedAt)) : '…',
    ],
  ];
  const origin = location.origin;

  return (
    <div className="-mt-8 grid gap-24 pb-8">
      <section className="dither -mx-5 px-5 pt-14 pb-12 sm:rounded-b-3xl">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div>
            <p className="note mb-5 flex items-center gap-2">
              {usage && !recorded && <span className="live-dot" aria-hidden="true" />}
              // meteora dlmm · coinmarketcap data · {recorded ? 'recorded session' : 'live'}
            </p>
            <h1 className="display text-5xl sm:text-6xl">
              Read the tide
              <br />
              <em>before</em> you LP.
            </h1>
            <p className="mt-5 max-w-[50ch] text-[16px] text-soft">
              Tidewatch screens Meteora DLMM pools with the CoinMarketCap API. It keeps frenzies, risky tokens and LP
              exits out of your way, ranks what is left, and shows the API call behind every number. It never touches
              your wallet.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href="#/radar"
                className="rounded-full bg-accent px-5 py-2.5 font-medium text-on-accent hover:bg-[#ff7240]"
              >
                Open the radar
              </a>
              <a href="#/judge" className="rounded-full border border-line px-5 py-2.5 text-ink hover:border-faint">
                The 60-second tour
              </a>
            </div>
            <dl className="mt-9 grid max-w-[560px] grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
              {stats.map(([name, value]) => (
                <div key={name}>
                  <dt className="note">{name}</dt>
                  <dd className="num mt-1 !text-xl text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            {ready && (
              <div className="mt-6 max-w-[560px]">
                <Headline scan={ready} />
              </div>
            )}
          </div>
          <div className="min-w-0 rounded-3xl border border-line bg-bg/70 p-5 backdrop-blur-sm">
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-[13px] text-soft">Every checked pool, this scan</span>
              <a href="#/radar" className="note hover:text-ink">
                // open table
              </a>
            </div>
            {ready && method ? (
              <PoolField
                rows={ready.rows}
                band={{
                  x: [method.rules.cooled.minDrawdownPct, method.rules.cooled.maxDrawdownPct],
                  y: [method.rules.cooled.minTurnover, method.rules.cooled.maxTurnover],
                }}
              />
            ) : (
              <p className="py-24 text-center text-soft">
                {radar?.ready === false ? 'The first scan is running.' : 'Loading the scan…'}
              </p>
            )}
          </div>
        </div>
      </section>

      <Section note="what it does" title="Three jobs, done the same way every time.">
        <div className="grid gap-4 md:grid-cols-3">
          <Card
            n="01"
            title="Screen"
            body="Reads the Meteora DLMM pools CMC lists, checks the most active ones in depth, and ranks pools that still trade after the hype ahead of the rest."
          />
          <Card
            n="02"
            title="Warn"
            body="Flags frenzies, risky tokens and large LP removals, and streams LP adds and removes so an exit shows up while it happens."
          />
          <Card
            n="03"
            title="Prove"
            body="Every number opens a receipt: endpoint, params, HTTP status, credits, a SHA-256 of the response and the first part of it."
          />
        </div>
      </Section>

      {ready && (
        <Section note="protection first" title="What this scan kept out of your way.">
          <Kept data={ready} rules={method?.rules} />
        </Section>
      )}

      <Section note="honest status" title="What is proven, and what is not yet.">
        <Thesis />
      </Section>

      <Section note="how it works" title="CoinMarketCap in, a decision you can check out.">
        <ol className="grid gap-4 lg:grid-cols-4">
          <Step
            n="read"
            title={`${method?.endpoints.length ?? '…'} REST endpoints, ${method?.websocket.length ?? '…'} WebSocket channels`}
            body="Pools, LP events, security, holders, candles and market context, all from one CMC client with a daily credit guard."
          />
          <Step
            n="rule"
            title="Fixed rules, first match wins"
            body="Bad data, risk, frenzy and quiet pools are sorted out before anything is scored. No model decides."
          />
          <Step
            n="rank"
            title="A score inside each class"
            body="Turnover, volatility, distance from the high, repeat LPs, holders and safety, each with its own points."
          />
          <Step
            n="prove"
            title="A receipt on every number"
            body="Labelled LIVE, CACHED, RECORDED or DERIVED, so you always know how fresh a figure is."
          />
        </ol>
      </Section>

      <Section note="where it fits" title="Read-only by design.">
        <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
          <table className="w-full min-w-[640px] text-[14px]">
            <thead>
              <tr className="border-b border-line">
                <th />
                <th className="!text-ink">Tidewatch</th>
                <th>LP automation bots</th>
                <th>DEX screeners</th>
                <th>Token risk checkers</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([label, ...cells]) => (
                <tr key={label} className="border-b border-line/60 last:border-0">
                  <td className="text-soft">{label}</td>
                  {cells.map((cell, index) => (
                    <td key={index} className={index === 0 ? 'font-medium text-ink' : 'text-faint'}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[13px] text-faint">
          Tidewatch can sit in front of a bot as a check. It does not replace one.
        </p>
      </Section>

      <Section note="for agents" title="The same answers over REST and MCP.">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <p className="max-w-[52ch] text-soft">
            Seven MCP tools (scan, pool report, repeat LPs, market regime, plan, watch, receipts) return the same bodies
            as the web app, receipts included. None of them can move funds. Agents get the ranking without holding a CMC
            key.
          </p>
          <div className="grid gap-2">
            <CopyLine text={`claude mcp add --transport http tidewatch ${origin}/mcp`} />
            <CopyLine text={`curl -s "${origin}/api/radar?limit=3"`} />
            <p className="text-[13px] text-faint">
              <a className="underline underline-offset-4 hover:text-ink" href="/openapi.json">
                OpenAPI
              </a>
              {' · '}
              <a className="underline underline-offset-4 hover:text-ink" href="/llms.txt">
                llms.txt
              </a>
              {' · '}
              <a className="underline underline-offset-4 hover:text-ink" href={REPO}>
                Source and tests
              </a>
            </p>
          </div>
        </div>
      </Section>

      <Section note="roadmap" title="Where it goes next.">
        <div className="grid gap-4 md:grid-cols-3">
          {ROADMAP.map(([when, items]) => (
            <div key={when} className="rounded-2xl border border-line bg-panel p-5">
              <p className="note mb-3">// {when}</p>
              <ul className="grid list-disc gap-2 pl-5 text-soft">
                {items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <section className="dither flex flex-col items-center rounded-3xl border border-line px-6 py-14 text-center">
        <Mark size={56} className="text-ink" />
        <h2 className="display mt-6 text-4xl">
          Check the pool, <em>then</em> decide.
        </h2>
        <p className="mt-3 max-w-[46ch] text-soft">
          Free to use, no sign-up, no wallet. Built by Syra on the CoinMarketCap API.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <a
            href="#/radar"
            className="rounded-full bg-accent px-5 py-2.5 font-medium text-on-accent hover:bg-[#ff7240]"
          >
            Open the radar
          </a>
          <a href={REPO} className="rounded-full border border-line px-5 py-2.5 hover:border-faint">
            Read the source
          </a>
        </div>
      </section>
    </div>
  );
}

const COMPARE: [string, string, string, string, string][] = [
  ['Needs your wallet', 'Never', 'Yes, to manage positions', 'No', 'No'],
  ['Scores pools for LPs', 'Yes, with fixed rules', 'Some do, method rarely shown', 'No, raw metrics', 'Tokens only'],
  ['Shows the API call behind each number', 'Yes, on every number', 'Not usually', 'Not usually', 'Not usually'],
  ['Live LP adds and removes', 'Yes, CMC WebSocket', 'Inside their own product', 'Rarely for DLMM', 'No'],
  ['Read-only access for agents', 'REST and MCP', 'Usually needs signing', 'Some REST APIs', 'Some REST APIs'],
];

function Section({ note, title, children }: { note: string; title: string; children: ReactNode }) {
  return (
    <section>
      <p className="note mb-3">// {note}</p>
      <h2 className="display mb-8 max-w-[24ch] text-3xl sm:text-4xl">{title}</h2>
      {children}
    </section>
  );
}

function Card({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-6">
      <span className="num text-accent">{n}</span>
      <h3 className="mt-3 text-xl font-medium">{title}</h3>
      <p className="mt-2 text-soft">{body}</p>
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <li className="border-t border-line pt-4">
      <span className="note">// {n}</span>
      <h3 className="mt-2 font-medium">{title}</h3>
      <p className="mt-1.5 text-[14px] text-soft">{body}</p>
    </li>
  );
}
