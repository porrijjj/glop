/** The stages of a record with what is in them, and why there is no file where somebody looks for one. */
import { keyBelow, nameBelow } from '#backend/rules/fork.ts';
import { idsOf } from '#backend/rules/lists.ts';
import type { Now } from '#backend/cache/now.ts';
import { takenBy } from '#backend/files/stage-file-types.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import type { Given } from '#calls/call.ts';
import type { show } from '#calls/show.ts';
import type { StagedHere } from './saved.ts';

export type Workflow = NonNullable<Given<(typeof show)['gives']>['workflow']>;
export type Step = Workflow['steps'][number];

/** Something of the whole record can be seen in it. */
const isSeen = ({ part, files }: Step) => part === undefined && files.some(({ state }) => state !== 'missing');
const hasFile = ({ files }: Step) => files.length > 0;

/** `here` are the steps at a stage, and `isUnchosen` says that something has to be chosen for it. Nothing when there is a file. */
function whyEmpty(here: readonly Step[], part: string | undefined, isUnchosen: boolean): Pick<Step, 'empty'> {
  const step = here.find((one) => one.part === part);
  if (step && hasFile(step)) return {};
  if (step && step.waiting.length > 0) return { empty: 'waiting' };
  if (part === undefined && here.some(hasFile)) return { empty: 'in parts' };
  return { empty: isUnchosen ? 'needs a choice' : 'nothing' };
}

/** With a note, something to choose or a validation, there is something to read besides its files. */
const isReviewable = (here: readonly Step[], isUnchosen: boolean) =>
  isUnchosen ||
  here.some(({ part, note, validations }) => validations.length > 0 || (part === undefined && note !== undefined));

/** `steps` are those of all stages, which only say what is in them so far. */
export function stagesOf(
  { here: { extension }, work: { forked_from: on }, stages }: StagedHere,
  { stages: rows = [] }: StoredRecord['row'],
  steps: readonly Step[],
  types: Now['types'],
): Pick<Workflow, 'forkedFrom' | 'opens' | 'stages' | 'steps'> {
  const all = rows.map((row, i) => {
    const { id, started = false, unchosen = [] } = stages[i] ?? {};
    const own = extension.stages.find((one) => one.id === id);
    const here = steps.filter(({ stage }) => stage === row.id);
    const isUnchosen = unchosen.length > 0;
    const takes = own && takenBy(own, types);
    const asked = unchosen.map(({ property, choices }) => ({ property: property.id, choices: idsOf(choices) }));
    const stage = {
      ...row,
      ...(own && { goal: own.goal, done: own.done }),
      ...(takes !== undefined && { takes }),
      started,
      reviewable: isReviewable(here, isUnchosen),
      ...whyEmpty(here, undefined, isUnchosen),
      ...(own?.approval === null && { unreviewed: true as const }),
      ...(own?.holds === 'several' && { several: true as const }),
      ...(isUnchosen && { unchosen: asked }),
    };
    return { stage, here, isUnchosen };
  });
  const opens = all.findLast(({ here }) => here.some(isSeen))?.stage.id;
  return {
    ...(on && {
      forkedFrom: { step: keyBelow(on), record: on.says?.id ?? on.origin.id, at: on.step, name: nameBelow(on) },
    }),
    ...(opens !== undefined && { opens }),
    stages: all.map(({ stage }) => stage),
    steps: steps.map((step) => {
      const { here = [], isUnchosen = false } = all.find(({ stage }) => stage.id === step.stage) ?? {};
      return { ...step, ...whyEmpty(here, step.part, isUnchosen) };
    }),
  };
}
