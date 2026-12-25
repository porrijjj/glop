/**
 * The `glop` command while we work on it. Until extensions can be installed, GLOP_AREAS names the area files to know.
 *
 *     node scripts/glop.ts find lantern
 */
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter } from 'node:path';
import { findFileTypes, OWN } from '#backend/extensions/file-types.ts';
import { command } from '#ways/command.ts';
import { readArea } from './convert/old.ts';

const areas = (process.env['GLOP_AREAS'] ?? '').split(delimiter).filter((one) => one !== '');
const { isFine, text } = await command(
  process.argv.slice(2),
  { folder: process.cwd(), home: homedir(), env: process.env, input: () => readFileSync(0, 'utf8').trim() },
  { areas: areas.map(readArea), types: await findFileTypes(OWN) },
);
(isFine ? process.stdout : process.stderr).write(`${text}\n`);
process.exitCode = isFine ? 0 : 1;
