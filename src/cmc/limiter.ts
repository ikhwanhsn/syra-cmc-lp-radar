const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const WINDOW_MS = 60_000;
/** Share of the minute that background scans may use, so a page view never waits behind one. */
const BACKGROUND_SHARE = 0.9;

/**
 * Caps concurrency, then either spaces call starts or allows `perWindow` starts per rolling minute.
 * Urgent jobs go first. `pause` holds every caller after a 429.
 */
export class Limiter {
  private active = 0;
  private nextStart = 0;
  private starts: number[] = [];
  private timer: NodeJS.Timeout | null = null;
  private readonly urgent: (() => void)[] = [];
  private readonly normal: (() => void)[] = [];

  constructor(
    private concurrency: number,
    private spacingMs: number,
    private perWindow = Infinity,
  ) {}

  configure(concurrency: number, spacingMs: number, perWindow = Infinity): void {
    this.concurrency = concurrency;
    this.spacingMs = spacingMs;
    this.perWindow = perWindow;
    this.pump();
  }

  pause(ms: number): void {
    this.nextStart = Math.max(this.nextStart, Date.now() + ms);
  }

  run<T>(job: () => Promise<T>, urgent = false): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      (urgent ? this.urgent : this.normal).push(() => {
        // Started inside a promise, so a job that throws at once still frees its slot.
        void (async () => job())()
          .then(resolve, reject)
          .finally(() => {
            this.active -= 1;
            this.pump();
          });
      });
      this.pump();
    });
  }

  private waitMs(urgent: boolean): number {
    const now = Date.now();
    const gap = this.nextStart - now;
    if (this.perWindow === Infinity) return gap;
    let expired = 0;
    while (expired < this.starts.length && (this.starts[expired] as number) <= now - WINDOW_MS) expired += 1;
    if (expired) this.starts.splice(0, expired);
    const limit = Math.max(1, Math.floor(urgent ? this.perWindow : this.perWindow * BACKGROUND_SHARE));
    const blocker = this.starts[this.starts.length - limit];
    return Math.max(gap, blocker === undefined ? 0 : blocker + WINDOW_MS - now);
  }

  private pump(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    while (this.active < this.concurrency) {
      const urgent = this.urgent.length > 0;
      const queue = urgent ? this.urgent : this.normal;
      if (queue.length === 0) return;
      const wait = this.waitMs(urgent);
      if (wait > 0) {
        this.timer = setTimeout(() => this.pump(), wait);
        return;
      }
      const start = queue.shift() as () => void;
      this.active += 1;
      const now = Date.now();
      this.nextStart = now + this.spacingMs;
      if (this.perWindow !== Infinity) this.starts.push(now);
      start();
    }
  }
}

export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  job: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let cursor = 0;
  const worker = async () => {
    while (cursor < items.length) {
      const index = cursor++;
      out[index] = await job(items[index] as T, index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export { sleep };
