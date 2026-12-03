import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const WS_CREDITS_PER_MESSAGE = 0.025;

interface Counter {
  day: string;
  rest: number;
  restCalls: number;
  wsMessages: number;
  /** credit_count that CMC reports on keyless calls. Nobody is billed for these. */
  keylessReported: number;
  keylessCalls: number;
}

export interface Usage extends Counter {
  wsCredits: number;
  total: number;
  cap: number;
  wsCap: number;
  restBlocked: boolean;
  wsBlocked: boolean;
}

function empty(day: string): Counter {
  return { day, rest: 0, restCalls: 0, wsMessages: 0, keylessReported: 0, keylessCalls: 0 };
}

/**
 * Daily credit guard (UTC days). Non-essential calls stop at the cap. Essential calls
 * (universe, regime, one-pool refresh) get a 10% grace so the page keeps working.
 */
export class Budget {
  private counter: Counter;
  private dirty = false;
  private lastSave = 0;

  constructor(
    private readonly file: string | null,
    readonly cap: number,
    readonly wsCap: number,
    private readonly now: () => number = Date.now,
  ) {
    this.counter = this.load();
  }

  private today(): string {
    return new Date(this.now()).toISOString().slice(0, 10);
  }

  private load(): Counter {
    const fresh = empty(this.today());
    if (!this.file) return fresh;
    try {
      const saved = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<Counter>;
      return saved.day === fresh.day ? { ...fresh, ...saved } : fresh;
    } catch {
      return fresh;
    }
  }

  private roll(): void {
    if (this.counter.day !== this.today()) this.counter = empty(this.today());
  }

  save(): void {
    if (!this.file || !this.dirty) return;
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.counter));
    renameSync(tmp, this.file);
    this.dirty = false;
    this.lastSave = this.now();
  }

  private touch(): void {
    this.dirty = true;
    if (this.now() - this.lastSave > 2000) this.save();
  }

  addRest(credits: number, keyed: boolean): void {
    this.roll();
    if (keyed) {
      this.counter.rest += credits;
      this.counter.restCalls += 1;
    } else {
      this.counter.keylessReported += credits;
      this.counter.keylessCalls += 1;
    }
    this.touch();
  }

  addWsMessage(): void {
    this.roll();
    this.counter.wsMessages += 1;
    this.touch();
  }

  canCallRest(essential: boolean): boolean {
    this.roll();
    return this.total() < (essential ? this.cap * 1.1 : this.cap);
  }

  canStream(): boolean {
    this.roll();
    return this.wsCredits() < this.wsCap && this.total() < this.cap;
  }

  private wsCredits(): number {
    return this.counter.wsMessages * WS_CREDITS_PER_MESSAGE;
  }

  private total(): number {
    return this.counter.rest + this.wsCredits();
  }

  usage(): Usage {
    this.roll();
    return {
      ...this.counter,
      wsCredits: this.wsCredits(),
      total: this.total(),
      cap: this.cap,
      wsCap: this.wsCap,
      restBlocked: !this.canCallRest(false),
      wsBlocked: !this.canStream(),
    };
  }
}
