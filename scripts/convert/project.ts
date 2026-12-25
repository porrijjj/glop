/** Converts a whole project into new files. Nothing is written here, and the old files are only read. */
import { addAsset } from './asset-files.ts';
import { careful } from './careful.ts';
import { completed } from './completed.ts';
import { differences, inMemory } from './compared.ts';
import { addLists, type New } from './lists.ts';
import { People } from './names.ts';
import type { OldProject } from './old.ts';
import { addPages } from './pages.ts';
import { typeOf, typesOf } from './revisions.ts';
import { addTask } from './task-files.ts';

export function convert(old: OldProject, areas: Parameters<typeof addPages>[1]): New {
  const made: New = { files: new Map(), copies: new Map(), problems: [], notices: [...old.leftOut] };
  const project = completed(old, made);
  const types = typesOf(areas.map(({ extension }) => extension));
  const people = new People(project.team);
  addLists(project, people, made);
  addPages(project, areas, people, made);
  for (const [id, task] of project.tasks)
    careful(task.place, made.problems, () => {
      addTask(id, task, project, people, made);
    });
  for (const [id, asset] of project.assets)
    careful(asset.place, made.problems, () => {
      addAsset(id, asset, typeOf(asset, types), { project, people, made });
    });
  if (made.problems.length === 0) made.problems.push(...differences(inMemory(made.files), project, { types, people }));
  return made;
}
