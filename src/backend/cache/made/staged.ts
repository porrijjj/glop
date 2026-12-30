/** What the cache keeps of a record with stages. */
import type { Item } from '#backend/cache/item.ts';
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import type { Read, SavedStaged } from '#backend/files/read.ts';
import { statusOfStaged } from '#backend/rules/statuses.ts';
import { factsOf, stagesOf, stepsOf, workersIn } from './staged-facts.ts';
import { type Choosing, coverOfStaged } from './cover.ts';
import { recordItem } from './record.ts';
import type { Standing } from './standing.ts';
import { isLost, told } from './unreadable.ts';

/** What it needs to know besides the record. */
export interface Around extends Choosing {
  readonly here: ExtensionHere;
  readonly setup: Setup;
}

/** `found` is where it stands. */
export function stagedItem(
  { value: saved, problems }: Read<SavedStaged>,
  found: Standing,
  { here, setup, ...by }: Around,
): Item {
  const { text } = saved;
  const { fork } = text;
  const standing: Standing = isLost(problems) ? { ...found, now: undefined } : found;
  const { now } = standing;
  const { ids } = setup.collections;
  const { id, category } = statusOfStaged(standing.work, now?.whole);
  const { id: owner } = here.extension;
  const cover = coverOfStaged(standing, saved.folder, by);
  const stages = stagesOf(standing, owner, setup);
  const steps = stepsOf(standing, setup);
  const { builds_on: on } = standing.recorded;
  const item = recordItem(
    saved,
    {
      status: { id, category },
      choice: ids.choice(owner, 'status', id),
      facts: factsOf(standing, here, setup),
      row: {
        ...(stages && { stages }),
        ...(cover && { cover }),
        ...(fork && now && { fork: { name: fork.origin.name, stage: ids.choice(owner, 'stage', fork.stage) } }),
      },
      names: { assignee: workersIn(steps, category) },
      ...(fork && now && { origin: fork.origin.id }),
      ...(now && { steps: [...steps.values()] }),
      problems: [...told(problems), ...standing.problems],
    },
    setup,
  );
  return on ? { ...item, on } : item;
}
