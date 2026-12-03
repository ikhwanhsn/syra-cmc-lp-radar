import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createApp } from '../app.js';
import { createMcpServer } from './server.js';

// stdout carries the protocol, so nothing else may print there.
const app = createApp();
app.live.start();
await createMcpServer(app, { allowPaid: true }).connect(new StdioServerTransport());
void app.radar
  .scan()
  .then(() => app.live.refresh())
  .catch((error: Error) => console.error(`First scan failed: ${error.message}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    app.live.stop();
    app.cmc.budget.save();
    process.exit(0);
  });
}
