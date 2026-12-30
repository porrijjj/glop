/** The stages of a record with what is in them, and why there is no file where somebody looks for one. */
import { type ForkedFrom, keyBelow, nameBelow } from '#backend/rules/fork.ts';
import { stagesBelow } from './stages-below.ts';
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

const belowOf = (now: Now, own: StagedHere, on: ForkedFrom) => ({
  step: keyBelow(on),
  record: on.says?.id ?? on.origin.id,
  at: on.step,
  ...(on.step === on.stage && { again: true as const }),
  name: nameBelow(on),
  stages: stagesBelow(now, own),
});

/** `steps` are those of all stages, which only say what is in them so far. */
export function stagesOf(
  own: StagedHere,
  { stages: rows = [] }: StoredRecord['row'],
  steps: readonly Step[],
  now: Now,
): Pick<Workflow, 'forkedFrom' | 'opens' | 'stages' | 'steps'> {
  const {
    here: { extension },
    work: { forked_from: on },
    stages,
  } = own;
  const all = rows.map((row, i) => {
    const { id, started = false, unchosen = [] } = stages[i] ?? {};
    const said = extension.stages.find((one) => one.id === id);
    const here = steps.filter(({ stage }) => stage === row.id);
    const isUnchosen = unchosen.length > 0;
    const takes = said && takenBy(said, now.types);
    const asked = unchosen.map(({ property, choices }) => ({ property: property.id, choices: idsOf(choices) }));
    const stage = {
      ...row,
      ...(said && { goal: said.goal, done: said.done }),
      ...(takes !== undefined && { takes }),
      started,
      reviewable: isReviewable(here, isUnchosen),
      ...whyEmpty(here, undefined, isUnchosen),
      ...(said?.approval === null && { unreviewed: true as const }),
      ...(said?.holds === 'several' && { several: true as const }),
      ...(isUnchosen && { unchosen: asked }),
    };
    return { stage, here, isUnchosen };
  });
  const opens = all.findLast(({ here }) => here.some(isSeen))?.stage.id;
  return {
    ...(on && { forkedFrom: belowOf(now, own, on) }),
    ...(opens !== undefined && { opens }),
    stages: all.map(({ stage }) => stage),
    steps: steps.map((step) => {
      const { here = [], isUnchosen = false } = all.find(({ stage }) => stage.id === step.stage) ?? {};
      return { ...step, ...whyEmpty(here, step.part, isUnchosen) };
    }),
  };
}
