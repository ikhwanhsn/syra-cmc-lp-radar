import { vi } from 'vitest';

// Tests are offline. Anything that reaches for the network fails loudly.
vi.stubGlobal('fetch', () => {
  throw new Error('Network access is blocked in tests');
});
