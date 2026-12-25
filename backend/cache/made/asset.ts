/** What the cache keeps of an asset. */
import type { Item } from '#backend/cache/item.ts';
import { type ExtensionHere, type Setup, userWith } from '#backend/cache/setup.ts';
import type { Read, SavedAsset } from '#backend/files/read.ts';
import { isOver } from '#backend/rules/category.ts';
import { categoryOfStep, statusOfAsset } from '#backend/rules/statuses.ts';
import { factsOf, stagesOf } from './asset-facts.ts';
import { type Choosing, coverOfAsset } from './cover.ts';
import { addedFacts, addedWords } from './property-facts.ts';
import { recordItem } from './record.ts';
import type { Standing } from './standing.ts';
import { isLost, told } from './unreadable.ts';

/** What it needs to know besides the asset. */
export interface Around extends Choosing {
  readonly here: ExtensionHere;
  readonly setup: Setup;
}

/** How far each step is, with the user who works on it or made what was handed in last. */
const stepsOf = ({ now }: Standing, setup: Setup) =>
  now &&
  Array.from(now.steps.values(), ({ workflow, step }) => {
    const by = userWith(setup, step.maker?.by)?.id;
    return { workflow, ...(by !== undefined && { by }) };
  });

/** `found` is where it stands. */
export function assetItem(
  { value: saved, problems }: Read<SavedAsset>,
  found: Standing,
  { here, setup, ...by }: Around,
): Item {
  const { text } = saved;
  const { epics, fork, properties } = text;
  const standing: Standing = isLost(problems) ? { ...found, now: undefined } : found;
  const { now } = standing;
  const { ids } = setup.collections;
  const { id, category } = statusOfAsset(standing.asset, now?.whole);
  const { id: owner } = here.extension;
  const cover = coverOfAsset(standing, saved.folder, by);
  const stages = stagesOf(standing, owner, setup);
  const steps = stepsOf(standing, setup);
  const left = isOver(category) ? [] : (steps ?? []).filter((step) => !isOver(categoryOfStep(step.workflow)));
  return recordItem(saved, {
    type: 'asset',
    status: { id, category },
    choice: ids.choice(owner, 'status', id),
    facts: { ...addedFacts(properties, 'asset', setup), ...factsOf(standing, here, setup) },
    words: addedWords(properties, 'asset', setup),
    row: {
      ...(stages && { stages }),
      ...(cover && { cover }),
      ...(fork && now && { fork: { name: fork.origin.name, stage: ids.choice(owner, 'stage', fork.stage) } }),
    },
    names: { epics, 'step-assignee': [...new Set(left.flatMap((step) => step.by ?? []))] },
    ...(fork && now && { origin: fork.origin.id }),
    ...(steps && { steps }),
    problems: [...told(problems), ...standing.problems],
  });
}
