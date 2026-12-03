import { request, useApi, type WatchData } from '../api';
import { ClassTag, Notice, Panel, Table, short } from '../ui';
import { AlertList, useLive } from './Live';

export function Watchlist() {
  const { data, error, reload } = useApi<WatchData>('/api/watchlist', 20_000);
  const { alerts } = useLive();
  if (error && !data) return <Notice tone="bad">Could not load the watchlist: {error}</Notice>;
  if (!data) return <Notice>Loading the watchlist…</Notice>;
  const pools = new Set(data.entries.map((entry) => entry.pool));
  const remove = async (pool: string) => {
    await request(`/api/watchlist/${pool}`, { method: 'DELETE' }).catch(() => undefined);
    reload();
  };
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-xl font-semibold">Watchlist</h1>
        <p className="text-soft">There are no accounts: everyone on this deployment shares this list.</p>
      </div>
      <Panel pad={false}>
        {data.entries.length === 0 ? (
          <p className="px-4 py-5 text-soft">Empty. Open a pool from the Radar and choose Watch pool.</p>
        ) : (
          <Table head={['Pool', 'Class', 'Band bottom', 'Band top', '']}>
            {data.entries.map((entry) => (
              <tr key={entry.pool} className="border-b border-line/60 last:border-0">
                <td>
                  <a href={`#/pool/${entry.pool}`} className="hover:text-accent">
                    {entry.symbol}
                  </a>{' '}
                  <span className="num text-[12px] text-faint">{short(entry.pool)}</span>
                </td>
                <td>
                  {entry.classification ? (
                    <ClassTag value={entry.classification} />
                  ) : (
                    <span className="text-faint">not scanned</span>
                  )}
                </td>
                <td className="num">{entry.bandBottom ?? 'none'}</td>
                <td className="num">{entry.bandTop ?? 'none'}</td>
                <td className="text-right">
                  <button className="text-soft hover:text-ink" onClick={() => void remove(entry.pool)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <Panel title="Alerts for watched pools">
        <AlertList alerts={alerts.filter((alert) => pools.has(alert.pool))} />
      </Panel>
    </div>
  );
}
