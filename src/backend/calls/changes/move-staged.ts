/** Cancels a record with stages. Everywhere else its status follows from its files and reviews. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { isCalled } from '#backend/rules/names.ts';
import { isByHand } from '#backend/rules/steps.ts';
import { aRecord } from '#backend/rules/type-names.ts';
import { cancel, CANCELED } from './cancel.ts';
import { extensionFor } from './checked.ts';

/** How to move the stages of it that nobody approves, which somebody can mean. */
function movable(now: Before, saved: SavedStaged): string {
  const { extension, types } = extensionFor(now, saved);
  const type = types.get(saved.stagedType);
  return extension.stages
    .filter(({ id }) => type !== undefined && isByHand(type, id))
    .map(({ id, name }) => `. To move ${name}, add --stage ${id}`)
    .join('');
}

/** Somebody can only cancel it. */
export function moveStaged(now: Before, saved: SavedStaged, takes: TakesOf<'move'>, all: Change): void {
  if (!isCalled(takes.status, CANCELED))
    throw new Refused(
      `${saved.text.name} is ${aRecord(saved.type)}; its status is computed from its files and reviews and can only be set to canceled${movable(now, saved)}`,
    );
  cancel(now, saved, takes, all);
}
