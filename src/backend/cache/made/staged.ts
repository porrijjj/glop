/** What the cache keeps of a record with stages. */
import type { Item } from '#backend/cache/item.ts';
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import type { Read, SavedStaged } from '#backend/files/read.ts';
import { eachOnce } from '#backend/rules/sentence.ts';
import { statusOfStaged } from '#backend/rules/statuses.ts';
import { factsOf, stagesOf, stepsOf, usesOf, workersIn } from './staged-facts.ts';
import { type Choosing, coverOfStaged } from './cover.ts';
import { recordItem } from './record.ts';
import type { Standing } from './standing.ts';
import { told } from './unreadable.ts';

/** What it needs to know besides the record. */
export interface Around extends Choosing {
  readonly here: ExtensionHere;
  readonly setup: Setup;
}

export function stagedItem(
  { value: saved, problems }: Read<SavedStaged>,
  standing: Standing,
  { here, setup, ...by }: Around,
): Item {
  const { now } = standing;
  const uses = usesOf(standing);
  const { ids } = setup.collections;
  const { id, category } = statusOfStaged(standing.work, now?.whole);
  const { id: owner } = here.extension;
  const cover = coverOfStaged(standing, here, saved.folder, by);
  const stages = stagesOf(standing, owner, setup);
  const steps = stepsOf(standing, setup);
  const item = recordItem(
    saved,
    {
      status: { id, category },
      choice: ids.choice(owner, 'status', id),
      facts: factsOf(standing, here, setup),
      row: {
        ...(stages && { stages }),
        ...(cover && { cover }),
      },
      names: { assignee: workersIn(steps, category) },
      ...(now && uses.length > 0 && { uses: [...new Set(uses.map((one) => one.id))] }),
      ...(now && { steps: [...steps.values()] }),
      problems: eachOnce([...told(problems), ...standing.problems]),
    },
    setup,
  );
  return uses.length > 0 ? { ...item, uses } : item;
}
