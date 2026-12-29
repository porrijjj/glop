/** What the system says about a project of a test while something changes it. */
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Names } from '#backend/files/look-some.ts';

/** All that is in a project, with what the system would notice of each. */
const there = (root: string) =>
  new Map(
    readdirSync(root, { recursive: true, withFileTypes: true }).map((row) => {
      const file = join(row.parentPath, row.name);
      const { ino, size, mtimeMs } = statSync(file);
      return [relative(root, file).replaceAll('\\', '/'), { ino, says: `${size} ${mtimeMs}` }];
    }),
  );

export async function noticed(root: string, work: () => void | Promise<void>): Promise<Names> {
  const before = there(root);
  await work();
  const now = there(root);
  const others = [...new Set([...before.keys(), ...now.keys()])].filter(
    (place) => before.get(place)?.ino !== now.get(place)?.ino || before.get(place)?.says !== now.get(place)?.says,
  );
  return new Map(others.map((place) => [place, before.get(place)?.ino !== now.get(place)?.ino]));
}
