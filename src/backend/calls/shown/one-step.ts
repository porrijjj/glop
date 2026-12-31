/** All there is to know about one step of a record. */
import type { Asking, TakesOf } from '#backend/calls/does.ts';
import { revisionAsked } from './asked-revision.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { type Called, stepAsked } from './asked-step.ts';
import type { Mentioned } from './names.ts';
import { earlierFilesOf } from './earlier-files.ts';
import { hiddenFrom, hiddenSaid, NOTHING, withoutHidden } from './first-look.ts';
import type { StagedHere } from './saved.ts';
import type { Workflow } from './stages.ts';
import { workflowOfRecord } from './workflow.ts';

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
  const hidden = isAll ? NOTHING : hiddenFrom(now, all, { me, step });
  const own = withoutHidden(all, hidden);
  const workflow = workflowOfRecord(now, own, record, mentioned, hidden.results);
  const said = hiddenSaid(hidden);
  if (step === undefined) return { workflow, ...said };
  const earlierFiles = earlierFilesOf(now, own, step, mentioned);
  const only = revision === undefined ? {} : { revision: revisionAsked(workflow, step, earlierFiles, revision) };
  return { workflow: onlyStep(workflow, step), step, earlierFiles, ...only, ...said };
}
