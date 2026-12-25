/**
 * Converts the saved files of a project to those of the new version. It goes away once all of ours are converted.
 *
 *     node scripts/convert.ts PROJECT [AREA.json ...]
 *
 * The new files are written beside the old ones, which stay as they are, except that Git no longer changes the line endings
 * of an asset's files. Everything is converted or nothing, and running it again gives the same files.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { ATTRIBUTES, keepingLineEndings } from '#backend/files/attributes.ts';
import { MARKER, PROJECT } from '#backend/files/places.ts';
import type { Area } from '#backend/rules/shapes.ts';
import { readArea, readOld, Wrong } from './convert/old.ts';
import { convert } from './convert/project.ts';

/** Keeps Git from changing the files of every folder whose fingerprints somebody approved, and glop's own. */
function keepLineEndings(root: string, files: ReadonlyMap<string, string>): void {
  for (const [place, said] of files) {
    if (basename(place) !== MARKER && place !== PROJECT) continue;
    const file = join(root, dirname(place), ATTRIBUTES);
    const { asset: whose = 'the project' } = JSON.parse(said) as { readonly asset?: string };
    const now = existsSync(file) ? readFileSync(file, 'utf8') : '';
    const text = keepingLineEndings(whose, now);
    if (text !== now) writeFileSync(file, text);
  }
}

/** Returns what nobody knows any more, or throws what somebody has to correct first. `meanwhile` is for a test. */
export function convertProject(
  root: string,
  areas: readonly Area[],
  meanwhile = (): void => undefined,
): readonly string[] {
  const old = readOld(root);
  const { files, copies, problems, notices } = convert(old, areas);
  const isThere = (place: string) => existsSync(join(root, place));
  const other = [...files].filter(
    ([place, text]) => isThere(place) && readFileSync(join(root, place), 'utf8') !== text,
  );
  problems.push(...other.map(([place]) => `${place} is there already and says something else, so move it away first`));
  if (problems.length > 0) throw new Wrong(problems.join('\n'));

  const texts = [...files].filter(([place]) => !isThere(place));
  const media = [...copies].filter(([place]) => !isThere(place));
  for (const [place] of [...texts, ...media]) mkdirSync(dirname(join(root, place)), { recursive: true });
  for (const [place, source] of media) copyFileSync(source, join(root, place));
  for (const [place, text] of texts) writeFileSync(join(root, place), text);
  meanwhile();
  if (!isDeepStrictEqual(readOld(root), old)) {
    for (const [place] of [...texts, ...media]) rmSync(join(root, place), { force: true });
    throw new Wrong('Somebody changed the project at the same time. Run it again when nobody works on it');
  }
  keepLineEndings(root, files);
  return notices;
}

function main([project, ...areas]: readonly string[]): string {
  if (project === undefined)
    throw new Wrong('Name one project and the areas of its assets: node scripts/convert.ts PROJECT [AREA.json ...]');
  return [...convertProject(resolve(project), areas.map(readArea)), 'Converted. The old files are still there.'].join(
    '\n',
  );
}

if (import.meta.main)
  try {
    console.log(main(process.argv.slice(2)));
  } catch (error) {
    console.log(`${error instanceof Error ? error.message : String(error)}\nNothing was converted.`);
    process.exitCode = 1;
  }
