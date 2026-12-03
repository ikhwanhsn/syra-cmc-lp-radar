import { useCallback, useEffect, useState } from 'react';
import type { Receipt } from '../../src/cmc/receipts';
import type { Metric } from '../../src/core/types';
import type {
  evidenceView,
  liveView,
  methodView,
  poolView,
  radarView,
  regimeView,
  repeatLpView,
  usageView,
} from '../../src/views';
import type { WatchEntry } from '../../src/live/watchlist';

type R = { receipts: Receipt[] };
export type RadarData = ReturnType<typeof radarView> & R;
export type ReadyRadar = Extract<RadarData, { ready: true }>;
export type PoolData = NonNullable<Awaited<ReturnType<typeof poolView>>> & R;
export type RegimeData = ReturnType<typeof regimeView> & R;
export type RepeatData = ReturnType<typeof repeatLpView> & R;
export type LiveData = ReturnType<typeof liveView> & R;
export type MethodData = ReturnType<typeof methodView>;
export type UsageData = ReturnType<typeof usageView>;
export type EvidenceData = ReturnType<typeof evidenceView>;
export type WatchData = { entries: (WatchEntry & { classification: string | null })[] };
export type { Metric, Receipt };

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
  return body;
}

export interface Loaded<T> {
  data: T | null;
  error: string | null;
  reload: () => void;
}

/** Fetches once, then every `everyMs` while the tab is visible. Keeps old data on a failed refresh. */
export function useApi<T>(path: string, everyMs = 0): Loaded<T> {
  const [state, setState] = useState<{ path: string; data: T | null; error: string | null }>({
    path,
    data: null,
    error: null,
  });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);
  useEffect(() => {
    let alive = true;
    const load = () =>
      request<T>(path)
        .then((data) => alive && setState({ path, data, error: null }))
        .catch(
          (error: Error) =>
            alive && setState((old) => ({ path, data: old.path === path ? old.data : null, error: error.message })),
        );
    void load();
    const timer = everyMs ? setInterval(() => !document.hidden && void load(), everyMs) : undefined;
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [path, everyMs, tick]);
  return { data: state.path === path ? state.data : null, error: state.error, reload };
}
