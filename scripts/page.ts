/**
 * Shows the page while we work on it, with a copy of the example that anything can be done to. A number adds as many tasks,
 * the oldest of them last.
 *
 *     npm run page
 *     npm run page -- 100000
 */
import { putCopies } from '#backend/cache/sample-copies.ts';
import { Here } from '#backend/calls/here.ts';
import { newId } from '#backend/files/ids.ts';
import { become } from '#backend/files/you.ts';
import { keepsFor } from '#backend/storage/keeps-for.ts';
import { serve } from '#ways/server.ts';
import { copyExample } from './example.ts';
import { page, startVite } from './vite-page.ts';

const PROJECT = 'saltport';
/** One of them is to do and the other in progress, so there are many of both. */
const COPIED = ['cnbdxt8tkp', 'pv6jdpgpn2'];
const HOUR = 3_600_000;

const count = Number(process.argv[2] ?? 0);
const { root, home, finds, remove } = await copyExample();
await become(keepsFor(home), () => ({ id: 'mnq2whrbbs', name: 'Theo', color: 'teal' }));
const here = new Here([{ id: PROJECT, folder: root }], finds, home);
await here.look(PROJECT);

const now = Date.now();
const all = Array.from({ length: count }, (_, i) => ({
  id: newId(),
  name: `Task ${i + 1}`,
  at: new Date(now - i * HOUR),
}));
for (const [n, task] of COPIED.entries())
  putCopies(
    root,
    task,
    all.filter((_, i) => i % COPIED.length === n),
  );

const glopper = await serve(here, { page });
const endVite = await startVite(glopper.server);
process.once('SIGINT', () => {
  glopper.end();
  here.close();
  void endVite().then(remove);
});
console.log(glopper.open(`/?project=${PROJECT}`));
