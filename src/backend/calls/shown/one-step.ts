/** All there is to know about one step of a record. */
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { type Called, stepAsked } from './asked-step.ts';
import type { Mentioned } from './names.ts';
import { earlierFilesOf } from './earlier-files.ts';
import type { StagedHere } from './saved.ts';
import type { Workflow } from './stages.ts';

interface Shown {
  readonly record: StoredRecord;
  /** Both are there only for a record whose steps are known. */
  readonly own: StagedHere | undefined;
  readonly workflow: Workflow | undefined;
  readonly mentioned: Mentioned;
}

/** Leaves out every other step, but for those it waits for, those that changed since and the done ones that matter to it. */
function onlyStep(workflow: Workflow, id: string): Workflow {
  const { before = [], waiting = [], since } = workflow.steps.find((step) => step.id === id) ?? {};
  const kept = new Set([id, ...before, ...waiting, ...(since?.steps ?? []), ...(since?.others ?? [])]);
  return { ...workflow, steps: workflow.steps.filter((step) => kept.has(step.id)) };
}

/** Its workflow, or what somebody asks for of it. */
export function askedOf(
  now: Now,
  { record, own, workflow, mentioned }: Shown,
  { fresh = false, ...called }: Called & { readonly fresh?: boolean | undefined },
) {
  const step = stepAsked(now, own, record, called);
  if (!own || !workflow) return {};
  if (step === undefined) return { workflow };
  return { workflow: onlyStep(workflow, step), step, earlierFiles: earlierFilesOf(now, own, step, mentioned, fresh) };
}
