/** All there is to know about one step of a record. */
import type { Asking, TakesOf } from '#backend/calls/does.ts';
import { foundAbout, hiddenAbout, revisionAsked, shownAbout } from './asked-revision.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { type Called, stepAsked } from './asked-step.ts';
import type { Mentioned } from './names.ts';
import { earlierFilesOf } from './earlier-files.ts';
import { hiddenFrom, hiddenSaid, NOTHING, withoutHidden } from './first-look.ts';
import type { StagedHere } from './saved.ts';
import type { Workflow } from './stages.ts';
import { reviewsOf, workflowOfRecord } from './workflow.ts';

interface Shown {
  readonly record: StoredRecord;
  /** Only of a record whose steps are known. */
  readonly own: StagedHere | undefined;
  readonly mentioned: Mentioned;
}

/** Leaves out every other step, but for those it waits for, those that changed since and the done ones that matter to it. */
function onlyStep(workflow: Workflow, id: string): Workflow {
  const { before = [], waiting = [], since } = workflow.steps.find((step) => step.id === id) ?? {};
  const kept = new Set([id, ...before, ...waiting, ...(since?.steps ?? []), ...(since?.others ?? [])]);
  return { ...workflow, steps: workflow.steps.filter((step) => kept.has(step.id)) };
}

/** Its workflow, or what somebody asks for of it. Without `all`, a reviewer doesn't get what they should only read after looking. */
export function askedOf(
  now: Asking,
  { record, own: all, mentioned }: Shown,
  { all: isAll = false, me, revision, ...called }: Called & Pick<TakesOf<'show'>, 'all' | 'me' | 'revision'>,
) {
  const step = stepAsked(now, all, record, called);
  if (!all) return {};
  const asked = step === undefined || revision === undefined ? undefined : revisionAsked(all, step, revision);
  const also = step === undefined || asked === undefined ? [] : foundAbout(all, step, asked).results;
  const hidden = isAll ? NOTHING : hiddenFrom(now, all, { me, step, also });
  const own = withoutHidden(all, hidden);
  const workflow = workflowOfRecord(now, own, record, mentioned, hidden.results);
  if (step === undefined) return { workflow, ...hiddenSaid(hidden) };
  const earlierFiles = earlierFilesOf(now, own, step, mentioned);
  const shown = { workflow: onlyStep(workflow, step), step, earlierFiles };
  if (asked === undefined) return { ...shown, ...hiddenSaid(hidden) };
  const found = shownAbout(own, step, asked, reviewsOf(now, own, mentioned));
  const said = hiddenSaid(hiddenAbout(hidden, all, step, { revision: asked, earlierFiles }));
  return { ...shown, revision: asked, found, ...said };
}
