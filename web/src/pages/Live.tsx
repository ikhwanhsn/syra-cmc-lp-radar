import { useEffect, useState } from 'react';
import { useApi, type LiveData } from '../api';
import { Notice, PageHead, Num, Panel, Table, registerReceipts, short, usd, utc } from '../ui';

type Event = LiveData['events'][number];
type Alert = LiveData['alerts'][number];

/** History from /api/live, then pushes from /api/stream merged on top. */
export function useLive() {
  const { data, error } = useApi<LiveData>('/api/live?receipts=compact', 20_000);
  const [events, setEvents] = useState<Event[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [connected, setConnected] = useState(false);
  registerReceipts(data?.receipts);
  useEffect(() => {
    const source = new EventSource('/api/stream');
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.addEventListener('lp', (message) =>
      setEvents((old) => [JSON.parse((message as MessageEvent<string>).data) as Event, ...old].slice(0, 200)),
    );
    source.addEventListener('alert', (message) =>
      setAlerts((old) => [JSON.parse((message as MessageEvent<string>).data) as Alert, ...old].slice(0, 50)),
    );
    return () => source.close();
  }, []);
  const merge = <T extends { id: string }>(fresh: T[], history: T[]) => [
    ...new Map([...fresh, ...history].map((item) => [item.id, item])).values(),
  ];
  return {
    data,
    error,
    connected,
    events: merge(events, data?.events ?? []),
    alerts: merge(alerts, data?.alerts ?? []),
  };
}

export function AlertList({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0)
    return <p className="text-soft">No alerts yet. Rules: LP exodus, frenzy heat, band break, repeat LPs adding.</p>;
  return (
    <ul className="grid gap-3">
      {alerts.slice(0, 20).map((alert) => (
        <li key={alert.id} className="border-b border-line/60 pb-3 last:border-0 last:pb-0">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <strong className={alert.type === 'REPEAT_LP_ADD' ? 'text-accent' : 'text-bad'}>
              {alert.type.replaceAll('_', ' ').toLowerCase()}
            </strong>
            <span className="num text-[12px] text-faint">{utc(alert.ts)}</span>
            <span className="text-[12px] text-faint">{alert.source}</span>
          </div>
          <p>
            <a className="hover:text-accent" href={`#/pool/${alert.pool}`}>
              {alert.message}
            </a>{' '}
            <Num title={alert.message} text="receipts" ids={alert.receiptIds} />
          </p>
          <p className="text-soft">{alert.exitPlan}</p>
        </li>
      ))}
    </ul>
  );
}

export function Live() {
  const { data, error, connected, events, alerts } = useLive();
  if (error && !data) return <Notice tone="bad">Could not load the live feed: {error}</Notice>;
  if (!data) return <Notice>Loading the live feed…</Notice>;
  const { status } = data;
  return (
    <div className="grid gap-6">
      <PageHead note="live_feed" title="Live liquidity">
        <p>
          {status.note} {connected ? '' : 'Reconnecting to this server…'}
        </p>
        <p className="note mt-1">
          mode {status.mode}, state {status.state}, subscriptions {status.subscriptions}, frames {status.frames}
          {status.lastError ? `, last error: ${status.lastError}` : ''}
        </p>
      </PageHead>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="LP adds and removes" pad={false}>
          {events.length === 0 ? (
            <p className="px-5 py-5 text-soft">
              {status.mode === 'websocket'
                ? 'Waiting for the first event.'
                : 'Watch a pool to start polling its LP events.'}
            </p>
          ) : (
            <Table head={['Time', 'Token', 'Type', 'USD', 'Wallet', 'Source']}>
              {events.slice(0, 60).map((event) => (
                <tr key={event.id} className="border-b border-line/60 last:border-0">
                  <td className="num whitespace-nowrap text-soft">{utc(event.ts)}</td>
                  <td>{event.symbol}</td>
                  <td className={event.type === 'add' ? 'text-good' : 'text-soft'}>{event.type}</td>
                  <td>
                    <Num title={`LP ${event.type}`} text={usd(event.usd)} ids={[event.receiptId]} />
                  </td>
                  <td className="num whitespace-nowrap" title={event.maker}>
                    {short(event.maker)}
                    {event.repeat && <span className="ml-2 font-sans text-accent">repeat LP</span>}
                  </td>
                  <td className="text-[12px] text-faint">{event.source}</td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
        <Panel title="Alerts">
          <AlertList alerts={alerts} />
        </Panel>
      </div>
    </div>
  );
}
