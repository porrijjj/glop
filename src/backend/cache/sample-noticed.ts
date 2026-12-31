/** What the system says about a project of a test while something changes it. */
import type { Names } from '#backend/files/names.ts';
import { allIn } from '#backend/files/sample-files.ts';

export async function noticed(root: string, work: () => void | Promise<void>): Promise<Names> {
  const before = allIn(root);
  await work();
  const now = allIn(root);
  const others = [...new Set([...before.keys(), ...now.keys()])].filter(
    (place) => before.get(place)?.id !== now.get(place)?.id || before.get(place)?.says !== now.get(place)?.says,
  );
  return new Map(others.map((place) => [place, before.get(place)?.id !== now.get(place)?.id]));
}
