/** Fixed-window request limiter per client, so a public page cannot drain the credit budget. */
export class RateLimiter {
  private windows = new Map<string, { start: number; count: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  allow(key: string): boolean {
    const now = this.now();
    if (this.windows.size > 5000) {
      for (const [id, window] of this.windows) if (now - window.start > this.windowMs) this.windows.delete(id);
    }
    const window = this.windows.get(key);
    if (!window || now - window.start > this.windowMs) {
      this.windows.set(key, { start: now, count: 1 });
      return true;
    }
    window.count += 1;
    return window.count <= this.limit;
  }
}
