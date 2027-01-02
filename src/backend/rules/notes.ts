/** What a step still needs, in words. */
import { whyAway } from './disk.ts';
import { type Obstacle, obstaclesTo, type Setting } from './conditions.ts';
import type { StatusOfStep } from './progress.ts';
import type { StagedType, StagedWork } from './shapes.ts';
import type { Sentence } from './sentence.ts';
import { hasFiles, hasReview, type StepWorkflow } from './step.ts';
import { nameUsed } from './uses.ts';
import { resultsFor, unsettledIn, type Unsettled, validationsFor, whyNoneDone, whyWrong } from './validations.ts';

/** A step with what the rules go by. */
export interface Asked {
  readonly type: StagedType;
  readonly work: StagedWork;
  readonly found: StepWorkflow;
  /** Those of its files that are gone. */
  readonly gone: readonly string[];
  /** Those that this computer doesn't have, so nobody here can approve them. */
  readonly away: readonly string[];
  /** The validations that a reviewer overrides, so nothing is asked of them. */
  readonly overridden?: readonly string[];
}
/** What the rules ask about whoever sets a status. */
export type Setter = Pick<Setting, 'hasNote' | 'isOwnWork' | 'mayReview'>;

const unsettled = ({ type, work, found: { step, results }, overridden = [] }: Asked): Unsettled => {
  const validations = validationsFor(type, work, step).filter(
    (one) => !overridden.includes(one.id) && whyWrong(type, one) === undefined,
  );
  return unsettledIn(type, validations, step, resultsFor(validations, results));
};

export function whyNot(to: StatusOfStep, asked: Asked, setter: Setter): Obstacle[] {
  const { type, found, gone, away } = asked;
  const { lacking, failed, open } = unsettled(asked);
  return obstaclesTo(to, {
    ...setter,
    progress: found.workflowProgress,
    hasReview: hasReview(type, found.step.stage),
    onlyUses: found.onlyUses,
    hasFiles: hasFiles(found.step),
    isLacking: gone.length > 0,
    isAway: away.length > 0,
    isLocked: found.isLocked && gone.length === 0,
    isUnchosen: found.unchosen.length > 0,
    validations: {
      isWrong: whyNoneDone(type).length > 0,
      isLacking: lacking.length > 0,
      isFailed: failed.length > 0,
      isOpen: open.length > 0,
    },
  });
}

/** What has to be there, in a sentence each. The others are about whoever sets it, or about other steps. */
const WORDS: Partial<Record<Obstacle, (asked: Asked) => Sentence[]>> = {
  'only uses files': ({ found }) => [
    `This stage only uses ${(found.step.uses ?? []).map(nameUsed).join(' and ')}. Attach files of its own first`,
  ],
  'has no files': () => ['Needs files'],
  'lacks files': ({ gone }) => gone.map((path) => `Missing file ${path}`),
  'is not here': ({ away }) => away.map(whyAway),
  'needs a choice': ({ found }) => found.unchosen.map(({ property }) => `Needs a choice for ${property.name}`),
  // It can be Done without anybody ever asking for a review, when its stage needed none or somebody wrote that by hand
  'has other files': ({ found }) => [
    found.step.made?.locked === undefined ? 'Set it to In review first' : 'Files changed since In review',
  ],
  'has a mistake': ({ type }) => whyNoneDone(type),
  'needs results': (asked) =>
    unsettled(asked).lacking.map(({ name, evidence }) => `Needs ${name}${evidence ? ', with evidence' : ''}`),
  'has failed': (asked) => unsettled(asked).failed.map(({ name }) => `${name} failed`),
  'is open': (asked) => unsettled(asked).open.map(({ name }) => `${name} is still open`),
};

export const inWords = (obstacle: Obstacle, asked: Asked): Sentence[] => WORDS[obstacle]?.(asked) ?? [];

/** Anybody who may set it. */
const SOMEBODY: Setter = { hasNote: true, isOwnWork: false, mayReview: true };

/**
 * What it needs before it can go on, also while it waits. With `isHiding` it says nothing about validations, since that
 * would give away what others found.
 */
export function needsOf(asked: Asked, isHiding = false): Sentence[] {
  const { type, found } = asked;
  const { workflowProgress, step } = found;
  if (workflowProgress === 'done' || found.onlyUses) return [];
  // Whoever has to review it can only do that with the files it was set to In review with
  const isReviewed = found.isLocked && (workflowProgress === 'in review' || workflowProgress === 'changed');
  const next = isReviewed || !hasReview(type, step.stage) ? 'done' : 'in review';
  const all = new Set([
    ...whyNot(next, asked, SOMEBODY),
    // Whoever makes the files can find that out before they ask for a review
    ...(next === 'in review' && hasFiles(step) ? (['has a mistake', 'needs results', 'has failed'] as const) : []),
  ]);
  return [...all]
    .filter((one) => !isHiding || !['needs results', 'has failed', 'is open'].includes(one))
    .flatMap((one) => inWords(one, asked));
}
