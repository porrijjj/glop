/** Converts a whole project into new files. Nothing is written here, and the old files are only read. */
import type { Area } from '#backend/rules/shapes.ts';
import { addAsset } from './asset-files.ts';
import { careful } from './careful.ts';
import { differences, inMemory } from './compared.ts';
import { addLists, type New } from './lists.ts';
import { People } from './names.ts';
import type { OldProject } from './old.ts';
import { areaOf } from './revisions.ts';
import { addTask } from './task-files.ts';

export function convert(project: OldProject, areas: readonly Area[]): New {
  const made: New = { files: new Map(), copies: new Map(), problems: [], notices: [...project.leftOut] };
  const people = new People(project.team);
  addLists(project, people, made);
  for (const [id, old] of project.tasks)
    careful(old.place, made.problems, () => {
      addTask(id, old, project, people, made);
    });
  for (const [id, old] of project.assets)
    careful(old.place, made.problems, () => {
      addAsset(id, old, areaOf(old, areas), { project, people, made });
    });
  if (made.problems.length === 0) made.problems.push(...differences(inMemory(made.files), project, { areas, people }));
  return made;
}
