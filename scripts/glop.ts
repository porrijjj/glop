/**
 * The `glop` command while we work on it. GLOP_AREAS and GLOP_HOME are explained in installed.ts, and also count for the glop
 * that `glop open` starts. That one goes on with the areas it was started with.
 *
 *     node scripts/glop.ts find lantern
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Refused } from '#backend/calls/refusal.ts';
import { command } from '#ways/command.ts';
import { browse, startServing } from '#ways/open.ts';
import { home, installed } from './installed.ts';

const page = join(import.meta.dirname, '../dist');
const programs = {
  page,
  start: () => {
    if (!existsSync(join(page, 'index.html'))) throw new Refused('The page is not built yet, so run npm run build');
    startServing(home);
  },
  browse,
};
const { isFine, text } = await command(
  process.argv.slice(2),
  {
    folder: process.cwd(),
    home,
    env: process.env,
    input: () => readFileSync(0, 'utf8').trim(),
    programs,
  },
  await installed(),
);
(isFine ? process.stdout : process.stderr).write(`${text}\n`);
process.exitCode = isFine ? 0 : 1;
