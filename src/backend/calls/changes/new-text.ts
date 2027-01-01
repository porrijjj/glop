/** What a new record with stages says, and what happens to it with that. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Part, StagedWork } from '#backend/files/formats.ts';
import type { Values } from '#backend/files/values.ts';
import type { StagedType } from '#backend/rules/shapes.ts';
import { firstOf } from '#backend/rules/staged-type.ts';
import { isWhole } from '#backend/rules/whole-ids.ts';
import { refuseWithout, withoutValues } from './lines-of-values.ts';
import { stagedWith } from './staged-text.ts';
import { asSaid, isSame } from './values-of-fork.ts';

export type Says = Pick<TakesOf<'add'>, 'name' | 'description' | 'properties'>;

/** What a fork begins with. */
export interface Begins extends Pick<StagedWork, 'steps'> {
  readonly values: Values;
  readonly parts: ReadonlyMap<string, Part>;
}

/** Without what a fork begins with, it has every stage its type goes through and no values. */
export function newText(now: Before, type: StagedType, says: Says, fork?: Begins) {
  const { record, files } = type;
  const { properties } = now.setup;
  const begins = asSaid(properties, fork?.values);
  const empty = {
    ...record,
    // Each asset has a folder, so none says it
    ...(files && isWhole(record.type) && { files_in: files }),
    name: says.name,
    about: null,
    files: [],
    properties: { ...withoutValues(properties, record), ...begins.properties },
    steps: fork?.steps ?? firstOf(type).map(({ id }) => ({ stage: id })),
    data: null,
  };
  const { text, sets } = stagedWith(now, { ...record, text: empty, events: begins.sets }, says);
  const all = [...begins.sets.filter((one) => !sets.some((set) => isSame(one, set))), ...sets];
  refuseWithout(properties, { ...record, name: says.name }, { text, events: all });
  return { text, sets: all };
}
