import { useApi, type MethodData, type RadarData, type UsageData } from '../api';
import { Notice, PageHead, Panel, ago, utc } from '../ui';

const REPO = 'https://github.com/ikhwanhsn/syra-cmc-lp-radar';

/** A short path through the app for someone with a minute to spare. Every figure comes from this server. */
export function Judge() {
  const { data: usage } = useApi<UsageData>('/api/usage', 15_000);
  const { data: radar } = useApi<RadarData>('/api/radar?limit=300&receipts=compact', 30_000);
  const { data: method } = useApi<MethodData>('/api/method');
  if (!usage || !radar || !method) return <Notice>Loading…</Notice>;
  const top = radar.ready ? radar.rows.find((row) => row.verdict.classification !== 'DATA_SUSPECT') : undefined;
  const origin = location.origin;
  const rest = method.endpoints.length;
  const ws = method.websocket.length;
  const live =
    usage.mode === 'recorded' ? 'a recorded session (real CMC responses, not live)' : `live CMC data (${usage.mode})`;
  const steps: [string, React.ReactNode][] = [
    [
      'See the ranking',
      <>
        <a className="text-accent hover:underline" href="#/">
          Radar
        </a>{' '}
        lists Meteora DLMM pools by class.{' '}
        {radar.ready
          ? `The last scan read ${radar.stats.fetched} pools ${radar.mode === 'recorded' ? `at ${utc(radar.finishedAt)}` : ago(radar.finishedAt)} and checked ${radar.rows.filter((row) => row.enrichment).length} of them.`
          : 'The first scan is still running.'}
      </>,
    ],
    [
      'Open a pool',
      top ? (
        <>
          <a className="text-accent hover:underline" href={`#/pool/${top.pool.address}`}>
            {top.pool.name}
          </a>{' '}
          is first right now. Its page shows every rule check, the score parts, a plan and when to leave.
        </>
      ) : (
        'Any row opens its pool page with rule checks, score parts, a plan and exit rules.'
      ),
    ],
    [
      'Check a number',
      'Select any underlined number. A receipt opens with the CMC endpoint, params, HTTP status, credits, SHA-256 and the start of the raw response.',
    ],
    [
      'Watch liquidity move',
      <>
        <a className="text-accent hover:underline" href="#/live">
          Live
        </a>{' '}
        shows LP adds and removes from the CMC WebSocket, and the alerts they trigger. Status now: {usage.live.mode},{' '}
        {usage.live.subscriptions} subscriptions.
      </>,
    ],
    [
      'Audit every call',
      <>
        <a className="text-accent hover:underline" href="#/evidence">
          Evidence
        </a>{' '}
        lists the last 200 CMC calls with their receipts.{' '}
        <a className="text-accent hover:underline" href={`${REPO}/blob/main/docs/API_FEEDBACK.md`}>
          API feedback
        </a>{' '}
        has curl repros for what got in the way.
      </>,
    ],
  ];
  const commands = [
    `curl -s "${origin}/api/radar?limit=1" | jq '.rows[0].verdict, .receipts[0]'`,
    `claude mcp add --transport http lp-radar ${origin}/mcp`,
  ];
  return (
    <div className="grid gap-6">
      <PageHead note="judge.md" title="The 60-second tour">
        No sign-up. This server is running on {live}. It uses {rest} CMC REST endpoints and {ws} WebSocket channels, and
        it never trades or signs.
      </PageHead>
      <ol className="grid gap-3">
        {steps.map(([title, body], index) => (
          <li key={title} className="flex gap-4 rounded-2xl border border-line bg-panel px-5 py-4">
            <span className="num !text-lg text-accent">{String(index + 1).padStart(2, '0')}</span>
            <div>
              <p className="font-medium">{title}</p>
              <p className="mt-0.5 text-soft">{body}</p>
            </div>
          </li>
        ))}
      </ol>
      <Panel title="For agents and terminals">
        <p className="mb-3 text-soft">The same answers, with receipts, over REST and MCP. No key needed here.</p>
        <div className="grid gap-2">
          {commands.map((command) => (
            <pre
              key={command}
              className="num overflow-x-auto rounded-xl border border-line bg-bg px-4 py-3 text-[12px]"
            >
              {command}
            </pre>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-faint">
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
          {' · '}
          <a className="underline underline-offset-4 hover:text-ink" href="#/about">
            Method and roadmap
          </a>
        </p>
      </Panel>
    </div>
  );
}
