/** Adds a fork, which goes on from one step of another record and follows what changes there. */
import type { Changes } from '#backend/calls/does.ts';
import { valuesOf } from '#backend/files/values.ts';
import { typeFrom } from '#backend/rules/fork.ts';
import type { calls } from '#calls/list.ts';
import { addedBefore } from './added-before.ts';
import { keepWith } from './add-staged.ts';
import { beginningOf, typeOfFork } from './beginning-of-fork.ts';
import { nameOfFork } from './place-of-fork.ts';
import { shownRecord } from './shown.ts';
import { stagedThere } from './staged-here.ts';

export const fork: Changes<typeof calls.fork> = (now, takes, all) => {
  const origin = stagedThere(now, takes.name);
  const { here, type } = typeOfFork(now, origin, takes.assetType);
  const name = nameOfFork(type, takes);
  const before = addedBefore(now, takes.id, type.record.type, name);
  if (before !== undefined) return shownRecord(before);
  const begins = beginningOf(now, origin, { here, type }, takes);
  const id = keepWith(now, { here, type: typeFrom(type, begins) }, { takes: { ...takes, name }, fork: begins }, all);
  const { ids } = now.setup.collections;
  return (after) => {
    const shown = shownRecord(id)(after);
    const values = valuesOf(stagedThere(after, id).saved);
    const isTaken = (one: string) => JSON.stringify(values[one]) === JSON.stringify(begins.values[one]);
    const taken = {
      from: origin.saved.text.name,
      properties: Object.keys(begins.values).filter(isTaken),
      stages: begins.also.map((stage) => ids.choice(here.extension.id, 'stage', stage)),
      parts: Array.from(begins.parts.values(), (part) => part.name),
    };
    return { ...shown, taken };
  };
};
