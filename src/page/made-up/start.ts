/** For tests: a server of its own for made-up records, at any free port or at this one. */
import { createServer } from 'node:http';
import { serve, type Answers } from './server.ts';

export async function start(answers: Answers, wanted = 0) {
  const server = createServer();
  const stop = serve(server, answers);
  const { promise, resolve } = Promise.withResolvers<void>();
  server.listen(wanted, '127.0.0.1', resolve);
  await promise;
  const address = server.address();
  const port = typeof address === 'object' ? (address?.port ?? 0) : 0;
  const end = () => {
    stop();
    server.close();
  };
  return { port, calls: `ws://127.0.0.1:${port}/calls`, end };
}
