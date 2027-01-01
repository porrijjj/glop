/** Saves what somebody says about any work. */
import type { Before } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import * as formats from '#backend/files/formats.ts';
import { textOf } from '#backend/files/places.ts';
import { goesThroughStages, type SavedStaged, type SavedRecord, type SavedByHand } from '#backend/files/read.ts';
import { stagedWith } from './staged-text.ts';
import { checkStaged, extensionFor } from './checked.ts';
import type { Said } from './said.ts';
import { signedBy, type Signing } from './signed.ts';
import { byHandWith } from './by-hand-text.ts';

type Sets = ReturnType<typeof byHandWith>['sets'];

function setStaged(now: Before, saved: SavedStaged, said: Said, all: Change): Sets {
  const here = extensionFor(now, saved);
  let sets: Sets = [];
  all.edit(formats.staged(saved.type), textOf(saved.place), (before) => {
    const { text, ...after } = stagedWith(now, { ...saved, text: before }, said, saved.id);
    ({ sets } = after);
    checkStaged(now, here, { ...saved, text }, saved);
    return text;
  });
  return sets;
}

function setByHand(now: Before, saved: SavedByHand, said: Said, all: Change): Sets {
  let sets: Sets = [];
  all.edit(formats.moved(saved.type), textOf(saved.place), (before) => {
    const { text, ...after } = byHandWith(now, { ...saved, text: before }, said, saved.id);
    ({ sets } = after);
    return text;
  });
  return sets;
}

/** Changes only the values of a record, whatever its type is. */
export function editValues(
  saved: SavedRecord,
  now: (before: formats.ByHandWork['properties']) => formats.ByHandWork['properties'],
  all: Change,
): void {
  const change = <Of extends Pick<formats.ByHandWork, 'properties'>>(text: Of): Of => ({
    ...text,
    properties: now(text.properties),
  });
  if (goesThroughStages(saved)) all.edit(formats.staged(saved.type), textOf(saved.place), change);
  else all.edit(formats.moved(saved.type), textOf(saved.place), change);
}

export function setRecord(now: Before, saved: SavedRecord, said: Said, signing: Signing, all: Change): void {
  const sets = goesThroughStages(saved) ? setStaged(now, saved, said, all) : setByHand(now, saved, said, all);
  for (const one of sets) all.happened(saved.place, { ...one, who: signedBy(now, signing) });
}
