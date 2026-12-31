/** What a new fork has of the work it is forked from, besides the stages it uses. */
import type { Now } from '#backend/cache/now.ts';
import { valuesOf } from '#backend/files/values.ts';
import type { Beginning } from './beginning-of-fork.ts';
import { type StagedHere, stagedThere } from './staged-here.ts';

/** Without the values that whoever made it said themselves. */
export function takenBy(after: Now, id: string, { saved, here }: StagedHere, begins: Beginning) {
  const values = valuesOf(stagedThere(after, id).saved);
  const { ids } = after.setup.collections;
  const isTaken = (one: string) => JSON.stringify(values[one]) === JSON.stringify(begins.values[one]);
  return {
    from: saved.text.name,
    properties: Object.keys(begins.values).filter(isTaken),
    stages: begins.also.map((stage) => ids.choice(here.extension.id, 'stage', stage)),
    parts: Array.from(begins.parts.values(), (part) => part.name),
  };
}
