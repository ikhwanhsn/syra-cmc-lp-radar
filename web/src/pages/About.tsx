import { useApi, type MethodData } from '../api';
import { ClassTag, Notice, PageHead, Panel, Table } from '../ui';

export function About() {
  const { data, error } = useApi<MethodData>('/api/method');
  if (error) return <Notice tone="bad">Could not load the method: {error}</Notice>;
  if (!data) return <Notice>Loading the method…</Notice>;
  const r = data.rules;
  const rules: [string, string][] = [
    ['DATA_SUSPECT', `Zero liquidity with volume, or turnover above ${r.suspectTurnover}x. Never ranked.`],
    [
      'RISK_BLOCK',
      `CMC security level is not safe-like, a high-risk item is hit, or one remove in 24h took more than ${r.risk.largestRemovePct}% of liquidity.`,
    ],
    [
      'FRENZY',
      `Pool under ${r.frenzy.maxAgeHours}h old, turnover above ${r.frenzy.turnover}x, 24h change above +${r.frenzy.change24hPct}%, or on CMC's new or trending list while under ${r.frenzy.taggedMaxAgeHours}h old.`,
    ],
    ['TOO_THIN', `Turnover below ${r.thin.turnover}x and hourly volatility below ${r.thin.hourlyVolPct}%.`],
    [
      'COOLED_RUNNER',
      `Age ${r.cooled.minAgeHours}h to ${r.cooled.maxAgeHours / 24} days, turnover ${r.cooled.minTurnover}x to ${r.cooled.maxTurnover}x, hourly volatility up to ${r.cooled.maxHourlyVolPct}%, ${r.cooled.minDrawdownPct}% to ${r.cooled.maxDrawdownPct}% below the 14-day high, and either ${r.cooled.minRepeatLps}+ repeat LPs or LP net flow not negative.`,
    ],
    ['WATCH', 'Everything else, including pools with missing inputs.'],
  ];
  return (
    <div className="grid gap-6">
      <PageHead note="rules.ts" title="Method">
        {data.source} Rules are fixed and deterministic. First match wins, in this order.
      </PageHead>
      <Panel pad={false}>
        <Table head={['Class', 'Rule']}>
          {rules.map(([name, text]) => (
            <tr key={name} className="border-b border-line/60 last:border-0">
              <td>
                <ClassTag value={name} />
              </td>
              <td className="text-soft">{text}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Score weights" pad={false}>
          <Table head={['Part', 'Max points']}>
            {Object.entries(r.weights).map(([name, value]) => (
              <tr key={name} className="border-b border-line/60 last:border-0">
                <td>{name}</td>
                <td className="num">{value}</td>
              </tr>
            ))}
          </Table>
        </Panel>
        <Panel title="Limits">
          <ul className="grid list-disc gap-1.5 pl-5 text-soft">
            {data.limits.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title="CMC endpoints" pad={false}>
        <Table head={['Endpoint', 'Plan', 'Used for']}>
          {data.endpoints.map((item) => (
            <tr key={item.id} className="border-b border-line/60 last:border-0">
              <td className="num whitespace-nowrap">
                {item.method} {item.path}
              </td>
              <td className="whitespace-nowrap text-soft">{item.plan}</td>
              <td className="text-soft">{item.purpose}</td>
            </tr>
          ))}
          {data.websocket.map((item) => (
            <tr key={item.channel} className="border-b border-line/60 last:border-0">
              <td className="num whitespace-nowrap">WS {item.channel}</td>
              <td className="text-soft">{item.plan}</td>
              <td className="text-soft">{item.purpose}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      <Panel title="Roadmap">
        <p className="mb-3 text-soft">Read-only for good: no trades, no keys, no signing.</p>
        <div className="grid gap-4 md:grid-cols-3">
          {ROADMAP.map(([when, items]) => (
            <div key={when}>
              <p className="note mb-2">// {when}</p>
              <ul className="grid list-disc gap-1.5 pl-5 text-soft">
                {items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

const ROADMAP: [string, string[]][] = [
  [
    'next 30 days',
    [
      'A forward scoreboard that proves or drops the cooled-runner thesis, published either way.',
      'Exit and band-break alerts on Telegram.',
      'A watchlist per visitor.',
      'The API feedback filed with CMC.',
    ],
  ],
  [
    'next 60 days',
    [
      'Orca Whirlpools and Raydium CLMM, then one EVM chain.',
      'Band-break alerts tested on live kline frames.',
      'Always-on hosting and a paid x402 endpoint for agents.',
    ],
  ],
  [
    'next 90 days',
    [
      "A pre-trade check for Syra's LP bot. The radar still only reads.",
      'A backtest with fees and impermanent loss, once CMC exposes fee tier and bin step.',
      'A monthly LP risk report.',
    ],
  ],
];
