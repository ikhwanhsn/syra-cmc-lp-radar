import { useCallback, useEffect, useState } from 'react';
import type { Receipt, ReceiptRef } from '../../src/cmc/receipts';
import type { Metric } from '../../src/core/types';
import type {
  evidenceView,
  findingsView,
  liveView,
  methodView,
  poolView,
  radarView,
  regimeView,
  repeatLpView,
  usageView,
} from '../../src/views';
import type { WatchEntry } from '../../src/live/watchlist';

/** The UI asks for compact receipts and loads the full one on click. */
type R = { receipts: ReceiptRef[] };
export type RadarData = ReturnType<typeof radarView> & R;
export type ReadyRadar = Extract<RadarData, { ready: true }>;
export type PoolData = NonNullable<Awaited<ReturnType<typeof poolView>>> & R;
export type RegimeData = ReturnType<typeof regimeView> & R;
export type RepeatData = ReturnType<typeof repeatLpView> & R;
export type LiveData = ReturnType<typeof liveView> & R;
export type MethodData = ReturnType<typeof methodView>;
export type UsageData = ReturnType<typeof usageView>;
export type FindingsData = NonNullable<ReturnType<typeof findingsView>>;
export type EvidenceData = Omit<ReturnType<typeof evidenceView>, 'receipts'> & R;
export type WatchData = { entries: (WatchEntry & { classification: string | null })[] };
export type { Metric, Receipt, ReceiptRef };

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

interface Stored {
  data: unknown;
  etag: string | null;
}

/** Last answer per path, so going back to a page is instant and an unchanged answer costs a 304. */
const store = new Map<string, Stored>();
const STORE_LIMIT = 60;

declare global {
  interface Window {
    /** Requests index.html started before this script loaded. */
    __early?: Record<string, Promise<Response> | undefined>;
  }
}

/** Returns the stored object itself when nothing changed, so React skips the render. */
async function load<T>(path: string): Promise<T> {
  const known = store.get(path);
  const early = window.__early?.[path];
  if (window.__early) delete window.__early[path];
  const again = () => fetch(path, known?.etag ? { headers: { 'If-None-Match': known.etag } } : undefined);
  const response = await (early ? early.catch(again) : again());
  if (response.status === 304 && known) return known.data as T;
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
  store.delete(path);
  store.set(path, { data: body, etag: response.headers.get('etag') });
  if (store.size > STORE_LIMIT) store.delete(store.keys().next().value as string);
  return body;
}

const stored = <T>(path: string) => (store.get(path)?.data as T | undefined) ?? null;

/** Fetches once, then every `everyMs` while the tab is visible. Keeps old data on a failed refresh. */
export function useApi<T>(path: string, everyMs = 0): Loaded<T> {
  const [state, setState] = useState<{ path: string; data: T | null; error: string | null }>(() => ({
    path,
    data: stored<T>(path),
    error: null,
  }));
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);
  useEffect(() => {
    let alive = true;
    const run = () =>
      load<T>(path)
        .then((data) => {
          if (!alive) return;
          setState((old) =>
            old.path === path && old.data === data && old.error === null ? old : { path, data, error: null },
          );
        })
        .catch((error: Error) => {
          if (!alive) return;
          setState((old) => ({ path, data: old.path === path ? old.data : null, error: error.message }));
        });
    void run();
    const timer = everyMs ? setInterval(() => !document.hidden && void run(), everyMs) : undefined;
    const onVisible = () => !document.hidden && void run();
    if (everyMs) document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [path, everyMs, tick]);
  return { data: state.path === path ? state.data : stored<T>(path), error: state.error, reload };
}
