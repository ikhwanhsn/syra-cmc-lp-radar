import { join } from 'node:path';
import { Budget } from './cmc/budget.js';
import { CmcClient } from './cmc/client.js';
import { LiveTransport, RecordedTransport } from './cmc/transport.js';
import { loadConfig, type Config } from './config.js';
import { Radar } from './core/radar.js';
import { Hub } from './live/sse.js';
import { Watchlist } from './live/watchlist.js';
import { LiveLayer } from './live/ws.js';

export interface App {
  config: Config;
  cmc: CmcClient;
  radar: Radar;
  hub: Hub;
  watchlist: Watchlist;
  live: LiveLayer;
}

/** Wires one engine that the server, MCP, CLI and scripts all share. */
export function createApp(config: Config = loadConfig()): App {
  const recorded = config.mode === 'recorded' ? new RecordedTransport(config.recordedDir) : null;
  const persist = recorded ? null : config.dataDir;
  const budget = new Budget(persist && join(persist, 'usage.json'), config.dailyCreditCap, config.wsDailyCreditCap);
  const recordedAt = recorded ? Date.parse(recorded.manifest.recordedAt) : 0;
  const cmc = new CmcClient({
    transport: recorded ?? new LiveTransport(),
    apiKey: config.apiKey,
    budget,
    // In recorded mode "now" is the moment of the recording, so ages and windows stay true.
    ...(recorded ? { now: () => recordedAt } : {}),
  });
  if (recorded) {
    // Ask for exactly what was recorded, and nothing else.
    config = { ...config, shortlist: recorded.manifest.shortlist };
  }
  const radar = new Radar(cmc, config);
  const hub = new Hub();
  const watchlist = new Watchlist(persist && join(persist, 'watchlist.json'));
  const live = new LiveLayer(radar, config, hub, watchlist);
  cmc.onRetire = (reason) => live.retire(reason);
  if (config.keyRetired) cmc.retired = { reason: config.keyRetired, at: new Date().toISOString() };
  const keyUntil = config.keyUntil;
  if (keyUntil !== null && cmc.keyed && !recorded) {
    const timer = setInterval(() => {
      if (Date.now() < keyUntil) return;
      clearInterval(timer);
      cmc.retireKey(`CMC_KEY_UNTIL (${new Date(keyUntil).toISOString()}) has passed, so the key is not used`);
    }, 60_000);
    timer.unref?.();
  }
  return { config, cmc, radar, hub, watchlist, live };
}
