/** The new files of a task or an epic. */
import { dirname, join } from 'node:path';
import { task } from '#backend/files/formats.ts';
import { writtenApart } from '#backend/files/json.ts';
import * as places from '#backend/files/places.ts';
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
  { files, copies, problems, notices }: New,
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
  const listed = new Map<string, string[]>();
  convertTask(id, old, people, (event) => (path) => {
    listed.set(event, [...(listed.get(event) ?? []), path]);
    return path;
  });
  const own = new Map<string, string>();
  const missing: string[] = [];
  const { text, events } = convertTask(id, old, people, (event, file) => {
    const saidIn = file === undefined ? old.place : join(dirname(old.place), file).replaceAll('\\', '/');
    return mover({ root, place: old.place, saidIn, event, paths: listed.get(event) ?? [] }, own, missing);
  });
  notices.push(...new Set(missing));
  const [first] = events;
  if (!first) throw new Error(`${old.place} has no event`);
  const place = places.newRecord('tasks', said.name, taskId(id), first.at);
  for (const [file, source] of own) copies.set(`${place}/${file}`, source);
  files.set(places.textOf('tasks', place), writtenApart(task, text));
  addEvents('tasks', place, events, files);
}
