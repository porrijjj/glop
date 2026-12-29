/** How large the files are that the records of a project can list, before somebody reads them. */
import { promises } from 'node:fs';
import { join, posix, relative } from 'node:path';
import { fewAtATime } from './few.ts';
import type { Mark } from './look.ts';
import { isEvent, isRead, MARKER } from './places.ts';

/** Those that aren't texts of Glopper, by their place. One that nobody can ask for now is left out. */
export async function sizesAside(root: string, seen: ReadonlyMap<string, Mark>): Promise<Map<string, Mark>> {
  const sizes = new Map([...seen].filter(([place]) => !isRead(place) && !isEvent(place)));
  const found = new Set<string>();
  const folders = [...seen.keys()]
    .filter((place) => posix.basename(place) === MARKER)
    .map((place) => posix.dirname(place));
  await fewAtATime(folders, async (folder) => {
    const rows = await promises.readdir(join(root, folder), { withFileTypes: true, recursive: true }).catch(() => []);
    for (const row of rows)
      if (row.isFile()) found.add(relative(root, join(row.parentPath, row.name)).replaceAll('\\', '/'));
  });
  await fewAtATime(
    [...found].filter((place) => !seen.has(place)),
    async (place) => {
      const file = await promises.stat(join(root, place)).catch(() => null);
      if (file) sizes.set(place, { size: file.size, changed: file.mtimeMs });
    },
  );
  return sizes;
}
