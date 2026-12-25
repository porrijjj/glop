/**
 * The `glop` command while we work on it. GLOP_HOME is explained in installed.ts, and also counts for the glop that
 * `glop open` starts.
 *
 *     node scripts/glop.ts find lantern
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Refused } from '#backend/calls/refusal.ts';
import { command } from '#ways/command.ts';
import { get } from '#ways/get.ts';
import { run } from '#ways/run.ts';
import { browse, startServing } from '#ways/open.ts';
import { finds, home } from './installed.ts';

const page = join(import.meta.dirname, '../dist');
const programs = {
  page,
  start: () => {
    if (!existsSync(join(page, 'index.html'))) throw new Refused('The page is not built yet, so run npm run build');
    startServing(home);
  },
  browse,
};
const { isFine, code, text } = await command(
  process.argv.slice(2),
  {
    folder: process.cwd(),
    home,
    env: process.env,
    input: () => readFileSync(0, 'utf8').trim(),
    tell: (line) => {
      process.stderr.write(`${line}\n`);
    },
    get,
    run,
    programs,
    guides: join(import.meta.dirname, '../skill'),
  },
  await finds(),
);
if (text !== '') (isFine ? process.stdout : process.stderr).write(`${text}\n`);
process.exitCode = code;
