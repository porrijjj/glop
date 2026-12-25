/** Converts the made-up projects of the answer sheet, for tests that only look at them. */
import { afterAll } from 'vitest';
import { remove } from '#backend/files/sample.ts';
import { convertProject } from '#scripts/convert.ts';
import { areasOf, open as openOld } from '#scripts/convert/sample.ts';

/** By name. Nothing here changes one, and making it takes most of the time. */
const roots = new Map<string, string>();
afterAll(() => {
  for (const root of roots.values()) remove(root);
});

export function open(name: string): string {
  const known = roots.get(name);
  if (known !== undefined) return known;
  const root = openOld(name, /./u);
  roots.set(name, root);
  convertProject(root, areasOf(name));
  return root;
}
