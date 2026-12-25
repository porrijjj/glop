/**
 * The `glop` command while we work on it. GLOP_HOME is explained in home.ts, and also counts for the glop that
 * `glop open` starts.
 *
 *     node scripts/glop.ts find lantern
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Refused } from '#backend/calls/refusal.ts';
import { startServing } from '#ways/open.ts';
import { home } from './home.ts';
import { finds } from './installed.ts';
import { start } from './start.ts';

const page = join(import.meta.dirname, '../dist/page');
await start({
  home,
  finds: await finds(),
  page,
  guides: join(import.meta.dirname, '../skill'),
  start: () => {
    if (!existsSync(join(page, 'index.html'))) throw new Refused('The page is not built yet, so run npm run build');
    startServing(home);
  },
});
