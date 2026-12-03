export interface StreamMessage {
  event: 'lp' | 'alert' | 'metric' | 'price' | 'status' | 'scan';
  data: unknown;
}

type Listener = (message: StreamMessage) => void;

export class Hub {
  private readonly listeners = new Set<Listener>();
  constructor(private readonly maxClients = 100) {}

  subscribe(listener: Listener): (() => void) | null {
    if (this.listeners.size >= this.maxClients) return null;
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  publish(message: StreamMessage): void {
    for (const listener of this.listeners) {
      try {
        listener(message);
      } catch {
        this.listeners.delete(listener);
      }
    }
  }

  get size(): number {
    return this.listeners.size;
  }
}
