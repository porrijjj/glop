/**
 * Converts the saved files of a project to those of the new version. It goes away once all of ours are converted.
 *
 *     node scripts/convert.ts PROJECT [AREA.json ...]
 *     node scripts/convert.ts AREA.json ...
 *
 * The new files are written beside the old ones, which stay as they are, except that Git no longer changes the line endings
 * of an asset's files. Everything is converted or nothing, and running it again gives the same files. When the old ones have
 * changed since, it refuses until somebody deletes what it made before. Areas without a project get an extension.json.
 */
import { existsSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { locked } from '#backend/files/lock.ts';
import { inWords, settle } from '#backend/files/write.ts';
import { Wrong } from './convert/old-files.ts';
import { convertArea, rightArea } from './convert/old-area.ts';
import { readOld } from './convert/old.ts';
import { convert } from './convert/project.ts';
import { isConverted, put } from './convert/put.ts';

/** Returns what the new files don't say any more, or throws what somebody has to correct first. `meanwhile` is for a test. */
export const convertProject = (
  root: string,
  areas: Parameters<typeof convert>[1],
  meanwhile = (): void => undefined,
): readonly string[] =>
  inWords(root, () =>
    locked(root, () => {
      settle(root); // one that was stopped halfway
      const old = readOld(root);
      const { problems, notices, ...made } = convert(old, areas);
      if (problems.length > 0) throw new Wrong(problems.join('\n'));
      isConverted(root, made); // or it is refused before anything is written
      meanwhile();
      if (!isDeepStrictEqual(readOld(root), old))
        throw new Wrong('Somebody changed the project at the same time. Run this again when nobody works on it');
      put(root, made);
      if (!isConverted(root, made)) throw new Wrong('Not everything reached the disk. Run this again');
      return notices;
    }),
  );

const isArea = (one: string) => basename(one) === 'area.json';

async function main(named: readonly string[]): Promise<string> {
  const [project, ...areas] = named;
  if (named.length > 0 && named.every(isArea)) {
    named.map(rightArea); // or none of them is changed
    await Promise.all(named.map(convertArea));
    return 'Converted.';
  }
  if (project === undefined)
    throw new Wrong('Name one project and the areas of its assets: node scripts/convert.ts PROJECT [AREA.json ...]');
  if (!existsSync(project)) throw new Wrong(`There is no folder ${project}`);
  return [...convertProject(resolve(project), areas.map(rightArea)), 'Converted. The old files are still there.'].join(
    '\n',
  );
}

if (import.meta.main)
  try {
    console.log(await main(process.argv.slice(2)));
  } catch (error) {
    console.log(`${error instanceof Error ? error.message : String(error)}\nNothing was converted.`);
    process.exitCode = 1;
  }
