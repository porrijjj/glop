import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { taskNow } from '#backend/files/now.ts';
import type { SavedTask } from '#backend/files/read.ts';
import { isOver } from '#backend/rules/category.ts';
import { nameOn } from './assign-task.ts';
import { reason, refuseNext } from './cancel.ts';
import { choose } from './choose.ts';
import { refuseLostNote, withNote } from './with-note.ts';

/** Moves an epic or a task to any status of the project. */
export function moveTask(now: Before, saved: SavedTask, takes: TakesOf<'move'>, all: Change): void {
  const { id: to, name, category } = choose(now.setup.statuses, takes.status, 'a status');
  if (category === 'canceled') reason(takes.note);
  if (isOver(category)) refuseNext(takes);
  if (taskNow(saved)?.status === to)
    refuseLostNote(takes, saved.events.findLast((event) => event.what === 'moved')?.note, saved.text.name, name);
  else all.happened(saved.place, { what: 'moved', to, ...withNote(now, takes) }, takes.id);
  const { assignee: user, by, info } = takes;
  if (user !== undefined) nameOn(now, saved, { user, by, info }, all);
}
