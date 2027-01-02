/** A step of a record with everything somebody needs to work on it or to review it. */
import type { Now } from '#backend/cache/now.ts';
import { awayOf, goneBelow, goneOf } from '#backend/calls/changes/looked-at.ts';
import { needsOf } from '#backend/rules/notes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { toolsFor } from '#backend/rules/validations.ts';
import { madeOf } from './made.ts';
import type { Reviews } from './reviews.ts';
import type { StagedHere } from './saved.ts';
import type { Step } from './stages.ts';
import { foundOf } from './validations.ts';

interface About {
  /** Its stage by the ID that has in the project. */
  readonly stage: string;
  /** The done steps that matter to it. */
  readonly before: readonly string[];
  /** Whether some of its results are left out. */
  readonly isHiding: boolean;
}

export function stepOf(
  { look, others, say }: Pick<Now, 'look' | 'others' | 'say'>,
  own: StagedHere,
  [key, found]: readonly [string, StepWorkflow],
  { stage, before, isHiding }: About,
  files: Pick<Step, 'files' | 'supporting'>,
  reviews: Reviews,
): Step {
  const { work, type, saved } = own;
  const { step, workflowProgress, waiting, onlyUses } = found;
  const [gone, away] = [goneOf({ step, saved, look }), awayOf({ step, saved, look })];
  // Nobody can compare with one that Git LFS has yet to download either, or that this computer doesn't have
  const lookWhole = (place: string) => {
    const file = look(place);
    return file?.toDownload === undefined && file?.isAway !== true ? file : undefined;
  };
  const notHere = workflowProgress === 'waiting' ? [] : goneBelow({ ...own, look: lookWhole, others }, found);
  return {
    id: key,
    stage,
    ...(step.part !== undefined && { part: step.part }),
    workflowProgress,
    before: [...before],
    waiting: [...waiting],
    open: !work.canceled && workflowProgress !== 'waiting' && workflowProgress !== 'done',
    ...(notHere.length > 0 && { notHere }),
    needs: needsOf({ type, work, found, gone, away }, isHiding).map(say),
    ...files,
    ...madeOf(own, key, found, reviews),
    tools: toolsFor(type, work, step).map(({ id, name, use, args }) =>
      Object.assign({ id, name, use }, args !== undefined && { args }),
    ),
    ...(onlyUses ? { validations: [] } : foundOf(own, [key, found], reviews)),
    ...reviews.left(found, key),
    earlier: reviews.earlier(key),
  };
}
