/** The new files of a task or an epic. */
import { task } from '#backend/files/formats.ts';
import { writtenApart } from '#backend/files/json.ts';
import * as places from '#backend/files/places.ts';
import { taskDiffers } from './check.ts';
import { addEvents } from './event-files.ts';
import type { New } from './lists.ts';
import { type People, taskId } from './names.ts';
import type { OldProject, OldRecord, OldTask } from './old.ts';
import { mover } from './mover.ts';
import { convertTask } from './tasks.ts';

export function addTask(
  id: string,
  old: OldRecord<OldTask>,
  { root, tasks, assets }: OldProject,
  people: People,
  { files, copies, problems }: New,
): void {
  const { said } = old;
  const lost = [
    ...(said.epic !== undefined && !tasks.has(said.epic) ? [`epic ${said.epic}`] : []),
    ...[...(said.assets ?? []), ...(said.mentions ?? [])]
      .filter((one) => !assets.has(one))
      .map((one) => `asset ${one}`),
  ];
  if (lost.length > 0)
    problems.push(`${old.place}: there is no ${lost.join(' and no ')}, so correct the ID or remove it`);
  const own = new Map<string, string>();
  const { text, events } = convertTask(id, old, people, mover(root, old.place, own));
  const [first] = events;
  if (!first) throw new Error(`${old.place} has no event`);
  const place = places.newTask(said.name, taskId(id), first.at);
  for (const [file, source] of own) copies.set(`${places.filesOf(place)}/${file}`, source);
  files.set(places.textOf('tasks', place), writtenApart(task, text));
  addEvents('tasks', place, events, files);
  const wrong = taskDiffers(said, { id: taskId(id), place, text, events }, people);
  problems.push(...wrong.map((one) => `${old.place}: ${one}`));
}
