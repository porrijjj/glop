/**
 * Converts the saved files of a project to those of the new version. It goes away once all of ours are converted.
 *
 *     node scripts/convert.ts PROJECT [AREA.json ...]
 *
 * The new files are written beside the old ones, which stay as they are, except that Git no longer changes the line endings
 * of an asset's files. Everything is converted or nothing, and running it again gives the same files. When the old ones have
 * changed since, it refuses until somebody deletes what it made before.
 */
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { locked } from '#backend/files/lock.ts';
import type { Area } from '#backend/rules/shapes.ts';
import { readArea, readOld, Wrong } from './convert/old.ts';
import { convert } from './convert/project.ts';
import { build, isConverted, put } from './convert/put.ts';

/** Returns what the new files don't say any more, or throws what somebody has to correct first. `meanwhile` is for a test. */
export const convertProject = (
  root: string,
  areas: readonly Area[],
  meanwhile = (): void => undefined,
): readonly string[] =>
  locked(root, () => {
    const old = readOld(root);
    const { problems, notices, ...made } = convert(old, areas);
    if (problems.length > 0) throw new Wrong(problems.join('\n'));
    const folder = isConverted(root, made) ? undefined : build(root, made);
    try {
      meanwhile();
      if (!isDeepStrictEqual(readOld(root), old))
        throw new Wrong('Somebody changed the project at the same time. Run this again when nobody works on it');
      put(root, folder, made);
    } finally {
      if (folder !== undefined) rmSync(folder, { recursive: true, force: true });
    }
    return notices;
  });

function main([project, ...areas]: readonly string[]): string {
  if (project === undefined)
    throw new Wrong('Name one project and the areas of its assets: node scripts/convert.ts PROJECT [AREA.json ...]');
  if (!existsSync(project)) throw new Wrong(`There is no folder ${project}`);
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
