/**
 * The `glopper` command that people get. `npm run build` makes one file of it, with everything it needs, since Node
 * takes most of its time to start for finding and reading many files. The page and the extensions that come with it lie
 * beside its folder.
 */
import { join } from 'node:path';
import { isMainThread } from 'node:worker_threads';
import { startServing } from '#ways/open.ts';
import { home } from './home.ts';
import { start } from './start.ts';

// This is also the program of a thread, which has begun by now with what it does
if (isMainThread)
  await start({
    home,
    page: join(import.meta.dirname, '../page'),
    guides: import.meta.dirname,
    own: join(import.meta.dirname, '../extensions'),
    start: () => {
      startServing(home);
    },
  });
