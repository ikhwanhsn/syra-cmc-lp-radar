import { useApi, type EvidenceData } from '../api';
import { Notice, Num, Panel, Table, registerReceipts, utc } from '../ui';

export function Evidence() {
  const { data, error } = useApi<EvidenceData>('/api/evidence', 10_000);
  registerReceipts(data?.receipts);
  if (error && !data) return <Notice tone="bad">Could not load evidence: {error}</Notice>;
  if (!data) return <Notice>Loading receipts…</Notice>;
  const u = data.usage;
  const stats: [string, string][] =
    data.mode === 'recorded'
      ? [
          ['Receipts', String(data.receipts.length)],
          [
            'REST credit_count in them',
            String(data.receipts.reduce((sum, item) => sum + (item.cmcStatus?.credit_count ?? 0), 0)),
          ],
        ]
      : [
          ['Billed credits today', `${u.total.toFixed(1)} of ${u.cap}`],
          ['WebSocket credits today', `${u.wsCredits.toFixed(1)} of ${u.wsCap}`],
          ['Keyless calls today', String(u.keylessCalls)],
          ['Keyless credit_count (not billed)', String(u.keylessReported)],
        ];
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-xl font-semibold">Evidence</h1>
        <p className="text-soft">The last 200 CMC calls this server made. {data.label}</p>
      </div>
      <dl className="grid grid-cols-2 gap-4 rounded-lg border border-line bg-panel px-4 py-4 lg:grid-cols-4">
        {stats.map(([name, value]) => (
          <div key={name}>
            <dt className="text-[12px] text-faint">{name}</dt>
            <dd className="num">{value}</dd>
          </div>
        ))}
      </dl>
      <Panel pad={false}>
        {data.receipts.length === 0 ? (
          <p className="px-4 py-5 text-soft">No calls yet.</p>
        ) : (
          <Table head={['Receipt', 'Fetched', 'Endpoint', 'HTTP', 'Credits', 'ms', 'Source']}>
            {data.receipts.map((receipt) => (
              <tr key={receipt.id} className="border-b border-line/60 last:border-0">
                <td>
                  <Num title={`Receipt ${receipt.id}`} text={receipt.id} ids={[receipt.id]} />
                </td>
                <td className="num whitespace-nowrap text-soft">{utc(receipt.fetchedAt)}</td>
                <td className="num whitespace-nowrap">
                  {receipt.method} {receipt.endpoint}
                </td>
                <td className={`num ${receipt.httpStatus >= 400 ? 'text-bad' : ''}`}>
                  {receipt.httpStatus}
                  {receipt.cmcStatus && receipt.cmcStatus.error_code !== '0'
                    ? ` (${receipt.cmcStatus.error_code})`
                    : ''}
                </td>
                <td className="num">
                  {receipt.cmcStatus?.credit_count ?? (receipt.mode === 'ws' ? '0.025 est.' : 'n/a')}
                </td>
                <td className="num">{receipt.latencyMs}</td>
                <td className="text-[12px] text-faint">
                  {receipt.mode}, {receipt.cache}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  );
}
