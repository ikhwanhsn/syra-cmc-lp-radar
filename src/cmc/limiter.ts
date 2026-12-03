const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Caps concurrency and spaces call starts. `pause` holds every caller after a 429. */
export class Limiter {
  private active = 0;
  private nextStart = 0;
  private readonly queue: (() => void)[] = [];

  constructor(
    private concurrency: number,
    private spacingMs: number,
  ) {}

  configure(concurrency: number, spacingMs: number): void {
    this.concurrency = concurrency;
    this.spacingMs = spacingMs;
  }

  pause(ms: number): void {
    this.nextStart = Math.max(this.nextStart, Date.now() + ms);
  }

  async run<T>(job: () => Promise<T>): Promise<T> {
    while (this.active >= this.concurrency) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active += 1;
    try {
      for (;;) {
        const wait = this.nextStart - Date.now();
        if (wait <= 0) break;
        await sleep(wait);
      }
      this.nextStart = Date.now() + this.spacingMs;
      return await job();
    } finally {
      this.active -= 1;
      this.queue.shift()?.();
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
