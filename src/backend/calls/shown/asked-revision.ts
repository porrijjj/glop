/** Which revision of a step somebody asks for. */
import { Refused } from '#backend/cache/refused.ts';
import { toUse } from '#backend/rules/lists.ts';
import type { earlierFilesOf } from './earlier-files.ts';
import type { Workflow } from './stages.ts';

/** As many letters of a revision as people read. */
const SHORT = 8;

/** All letters of the revision that somebody asks for: of the files the step has, of those it had, or of any review. */
export function revisionAsked(
  workflow: Workflow,
  id: string,
  earlier: ReturnType<typeof earlierFilesOf>,
  called: string,
): string {
  const step = workflow.steps.find((one) => one.id === id);
  const all = [
    step?.revision,
    ...earlier.map(({ revision }) => revision),
    ...(step?.earlier ?? []).map(({ review }) => review.revision),
  ];
  const known = [...new Set(all.flatMap((one) => one ?? []))];
  const found = known.find((one) => one.startsWith(called.toLowerCase()));
  if (found !== undefined) return found;
  throw new Refused(`Unknown revision ${called}${toUse(known.map((one) => one.slice(0, SHORT)))}`);
}
