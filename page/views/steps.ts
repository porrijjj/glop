/** What the stages and steps of an open asset say, in words. */
import type { File } from '#calls/shapes/files.ts';
import type { Known } from '#page/data/record.ts';
import { stageIn, type Shown } from './facts.tsx';

export type Asset = NonNullable<Known['asset']>;
export type Step = Asset['steps'][number];
export type Stage = Asset['stages'][number];

export const madeFor = ({ live, files }: Step): readonly File[] => [...live, ...files];

const isThere = ({ state }: File) => state !== 'missing';
/** The file that stands for a step in a stage that holds one. */
export const mainOf = (all: readonly File[]) => all.find(isThere) ?? all[0];

const and = (all: readonly string[]) =>
  all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all.join('');

/** Each part, followed by those inside it. */
function inOrder({ parts }: Asset): Asset['parts'] {
  const under = (part: Asset['parts'][number]): Asset['parts'] => [
    part,
    ...parts.filter(({ id, parent }) => parent === part.id && id !== part.id).flatMap(under),
  ];
  return parts.filter(({ parent }) => !parts.some(({ id }) => id === parent)).flatMap(under);
}

/** The step of the whole asset at a stage, and those of its parts in order. */
export function stepsAt(asset: Asset, stage: Stage) {
  const here = asset.steps.filter((step) => step.stage === stage.id);
  const parts = inOrder(asset).flatMap(({ id, name }) => {
    const step = here.find(({ part }) => part === id);
    return step ? [{ step, name }] : [];
  });
  return { whole: here.find(({ part }) => part === undefined), parts };
}

/**
 * What of an asset is open: a stage and what of it, or Details without one. `step` and `sub` are those of the address. One
 * that says no stage somebody has started opens the furthest with something to see.
 */
export function openAt(asset: Asset, { step, sub }: { step?: string | undefined; sub?: string | undefined }) {
  const { stages, opens } = asset;
  const stage =
    stages.find(({ id, started }) => started && String(id) === step) ?? stages.find(({ id }) => id === opens);
  if (!stage || sub === 'details') return null;
  const { whole, parts } = stepsAt(asset, stage);
  const hasFound =
    whole?.note !== undefined ||
    stage.unchosen !== undefined ||
    [whole, ...parts.map((part) => part.step)].some((one) => one !== undefined && one.validations.length > 0);
  const subs = [
    { id: 'main', name: 'Main' },
    ...(hasFound ? [{ id: 'validations', name: 'Validations' }] : []),
    ...(parts.length > 0 ? [{ id: 'parts', name: 'Parts' }] : []),
  ];
  return { stage, whole, parts, subs, sub: subs.find(({ id }) => id === sub)?.id ?? 'main' };
}

/** What `from` waits for. What both share goes without saying. */
export function waitsFor(shown: Shown, { steps, stages, parts }: Asset, from: Step) {
  const names = from.waiting.map((wanted) => {
    const step = steps.find(({ id }) => id === wanted);
    const at = stages.find(({ id }) => id === step?.stage);
    if (!step || !at) return wanted;
    const stage = stageIn(shown, at).name;
    const part = parts.find(({ id }) => id === step.part)?.name;
    if (part === undefined || from.part === step.part) return stage;
    return from.stage === step.stage ? part : `${part} (${stage})`;
  });
  return `Waiting for ${and(names)} to be done.`;
}

/** An approval that no longer covers everything it has to. */
export function backInReview({ reopened, validations }: Step) {
  const all = validations.filter(({ id }) => reopened.includes(id));
  const unrun = all.filter(({ outcome }) => outcome === undefined);
  const some = unrun.length > 0 ? unrun : all;
  const [are, have, their] =
    some.length > 1 ? ['are', 'have no results', 'their results'] : ['is', 'has no result', 'its result'];
  const why = unrun.length > 0 ? ` and ${have} yet` : `, and the reviewer has not seen ${their} yet`;
  return `Back in review: ${and(some.map(({ name }) => name))} ${are} now required${why}.`;
}

/** Everything one row still waits for, the whole asset last. A long list is cut short, and `all` has the rest. */
export function waitedFor(parts: readonly string[], withWhole: boolean) {
  const whole = parts.length > 0 ? 'the whole asset' : 'Whole asset';
  const names = withWhole ? [...parts, whole] : parts;
  if (names.length <= 4) return { says: and(names) };
  return { says: `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`, all: and(names) };
}

/** What the review of its files as they are found, in the same words as a validation. */
export function outcomeOf({ review, current }: Step) {
  if (review && current) return review.verdict === 'approved' ? 'pass' : 'fail';
  return null;
}

/** Something was found about it, but not about the files as they are. */
export const isOutdated = ({ review, validations, current }: Step) =>
  !current && (review !== undefined || validations.some(({ results }) => results.length > 0));
