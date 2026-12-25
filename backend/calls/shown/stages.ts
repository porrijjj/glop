/** The stages of an asset with what is in them, and why there is no file where somebody looks for one. */
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { Given } from '#calls/call.ts';
import type { show } from '#calls/show.ts';
import type { AssetHere } from './saved.ts';

export type Asset = NonNullable<Given<(typeof show)['gives']>['asset']>;
export type Step = Asset['steps'][number];

/** Something of the whole asset can be seen in it. */
const isSeen = ({ part, live, files }: Step) =>
  part === undefined && [...live, ...files].some(({ state }) => state !== 'missing');
const hasFile = ({ live, files }: Step) => live.length + files.length > 0;

/** `here` are the steps at a stage, and `needsTag` says that one has to be chosen for it. Nothing when there is a file. */
function whyEmpty(here: readonly Step[], part: string | undefined, needsTag: boolean): Pick<Step, 'empty'> {
  const step = here.find((one) => one.part === part);
  if (step && hasFile(step)) return {};
  if (step && step.waiting.length > 0) return { empty: 'waiting' };
  if (part === undefined && here.some(hasFile)) return { empty: 'in parts' };
  return { empty: needsTag ? 'needs a tag' : 'nothing' };
}

/** With a note, a tag to choose or a validation, there is something to read besides its files. */
const isReviewable = (here: readonly Step[], needsTag: boolean) =>
  needsTag ||
  here.some(({ part, note, validations }) => validations.length > 0 || (part === undefined && note !== undefined));

/** `steps` are those of all stages, which only say what is in them so far. */
export function stagesOf(
  now: Now,
  { here: { extension }, stages }: AssetHere,
  { stages: rows = [] }: StoredRecord['row'],
  steps: readonly Step[],
): Pick<Asset, 'opens' | 'stages' | 'steps'> {
  const { ids } = now.setup.collections;
  const all = rows.map((row, i) => {
    const { id, started = false, unchosen = [] } = stages[i] ?? {};
    const own = extension.stages.find((one) => one.id === id);
    const here = steps.filter(({ stage }) => stage === row.id);
    const needsTag = unchosen.length > 0;
    const tags = unchosen.map(({ group, tags: fit }) => ({
      group: ids.property(extension.id, group.id),
      tags: fit.map((tag) => ids.choice(extension.id, group.id, tag.id)),
    }));
    const stage = {
      ...row,
      ...(own && { goal: own.goal, done: own.done }),
      started,
      reviewable: isReviewable(here, needsTag),
      ...whyEmpty(here, undefined, needsTag),
      ...(own?.holds === 'several' && { several: true as const }),
      ...(needsTag && { unchosen: tags }),
    };
    return { stage, here, needsTag };
  });
  const opens = all.findLast(({ here }) => here.some(isSeen))?.stage.id;
  return {
    ...(opens !== undefined && { opens }),
    stages: all.map(({ stage }) => stage),
    steps: steps.map((step) => {
      const { here = [], needsTag = false } = all.find(({ stage }) => stage.id === step.stage) ?? {};
      return { ...step, ...whyEmpty(here, step.part, needsTag) };
    }),
  };
}
