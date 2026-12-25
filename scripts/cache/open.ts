/** Converts the made-up projects of the answer sheet, for tests that only look at them. */
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterAll } from 'vitest';
import { put, remove } from '#backend/files/sample.ts';
import { readOld } from '#scripts/convert/old.ts';
import { convert } from '#scripts/convert/project.ts';
import { areasOf, open as openOld } from '#scripts/convert/sample.ts';

/** By name. Nothing here changes one, and making it takes most of the time. */
const roots = new Map<string, string>();
afterAll(() => {
  for (const root of roots.values()) remove(root);
});

/** Nobody else knows the project yet, so it is written without waiting for the disk. */
export function open(name: string): string {
  const known = roots.get(name);
  if (known !== undefined) return known;
  const root = openOld(name, /./u);
  roots.set(name, root);
  const { files, copies, problems } = convert(readOld(root), areasOf(name));
  if (problems.length > 0) throw new Error(problems.join('\n'));
  for (const [place, text] of files) put(root, place, text);
  for (const [place, source] of copies) {
    mkdirSync(dirname(join(root, place)), { recursive: true });
    copyFileSync(source, join(root, place));
  }
  return root;
}
