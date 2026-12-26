/** Reads what the new files say and compares every record with its old files. */
import { type Files, outline } from '#backend/files/look.ts';
import { readAsset, readShared, readTask } from '#backend/files/read.ts';
import { assetDiffers, taskDiffers } from './check.ts';
import { assetId, type People, taskId } from './names.ts';
import type { OldProject } from './old.ts';
import { type TypesOfAreas, typeOf } from './revisions.ts';

/** New files that are not written yet. */
export const inMemory = (files: ReadonlyMap<string, string>): Files => ({
  places: new Map(Array.from(files.keys(), (place) => [place, { size: 0, changed: 0 }])),
  shut: new Map(),
  text: (place) => files.get(place) ?? '',
});

/** What is wrong with the new files, or says something else than before. */
export function differences(
  files: Files,
  { tasks, assets }: OldProject,
  { types, people }: { readonly types: TypesOfAreas; readonly people: People },
): string[] {
  const found = outline(files);
  const problems = [...found.problems, ...readShared(files).problems];
  const wrong: string[] = [];
  for (const [id, { place, said }] of tasks) {
    const task = found.tasks.get(taskId(id));
    const read = task && readTask(files, task);
    problems.push(...(read?.problems ?? []));
    const why = read?.value ? taskDiffers(said, read.value, people) : ['it has no new files'];
    wrong.push(...why.map((one) => `${place}: ${one}`));
  }
  for (const [id, old] of assets) {
    const type = typeOf(old, types);
    const asset = found.assets.get(assetId(id));
    const read = asset && readAsset(files, asset);
    problems.push(...(read?.problems ?? []));
    const why = read?.value ? assetDiffers(old, type, read.value, people) : ['it has no new files'];
    wrong.push(...why.map((one) => `${old.place}: ${one}`));
  }
  if (found.tasks.size + found.assets.size > tasks.size + assets.size)
    wrong.push('There are more records than before, and the conversion does not know why. It has to learn this first');
  return [...problems.map(({ place, why }) => `${place}: ${why}`), ...wrong];
}
