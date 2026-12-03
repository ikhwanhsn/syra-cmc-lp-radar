import { createHash, randomUUID } from 'node:crypto';

const MAX_BODIES = 32;

/** Serialises a response once per version, and answers repeat readers with 304. */
export class BodyCache {
  // A restart reuses receipt ids, so versions from another process must never match.
  private readonly boot = randomUUID();
  private readonly bodies = new Map<string, { etag: string; body: string }>();

  etag(version: string): string {
    return `W/"${createHash('sha256').update(`${this.boot}${version}`).digest('base64url').slice(0, 22)}"`;
  }

  body(key: string, etag: string, build: () => unknown): string {
    const hit = this.bodies.get(key);
    if (hit?.etag === etag) return hit.body;
    const body = JSON.stringify(build());
    this.bodies.delete(key);
    this.bodies.set(key, { etag, body });
    if (this.bodies.size > MAX_BODIES) this.bodies.delete(this.bodies.keys().next().value as string);
    return body;
  }
}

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
