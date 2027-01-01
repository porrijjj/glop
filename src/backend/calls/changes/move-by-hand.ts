import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { byHandNow } from '#backend/files/now.ts';
import type { SavedByHand } from '#backend/files/read.ts';
import { isOver } from '#backend/rules/category.ts';
import { nameOn } from './assign-by-hand.ts';
import { reason, refuseNext } from './cancel.ts';
import { choose } from './choose.ts';
import { refuseLostNote, withNote } from './with-note.ts';

/** Moves work without stages to any status of the project. */
export function moveByHand(now: Before, saved: SavedByHand, takes: TakesOf<'move'>, all: Change): void {
  const { id: to, name, category } = choose(now.setup.statuses, takes.status, 'a status');
  if (category === 'canceled') reason(takes.note);
  if (isOver(category)) refuseNext(takes);
  if (byHandNow(saved)?.status === to)
    refuseLostNote(takes, saved.events.findLast((event) => event.what === 'moved')?.note, saved.text.name, name);
  else all.happened(saved.place, { what: 'moved', to, ...withNote(now, takes) }, takes.id);
  const { assignee: user, by, info } = takes;
  if (user !== undefined) nameOn(now, saved, { user, by, info }, all);
}
