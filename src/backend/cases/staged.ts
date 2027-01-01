/** What the rules say about a record and what comes with it. */
import { stagedTypesOf } from '#backend/rules/staged-type.ts';
import { stagedStatus } from '#backend/rules/staged.ts';
import { fileProblems, type Found } from '#backend/rules/disk.ts';
import type { StagedWork, Extension } from '#backend/rules/shapes.ts';
import { workflowOf } from '#backend/rules/steps.ts';
import type { User } from '#backend/rules/team.ts';
import { stepAnswer } from './step.ts';

/** Where a record and each of its steps stand. */
export function staged(one: { extension: Extension; work: StagedWork; users?: readonly User[] }) {
  const type = stagedTypesOf(one.extension).get(one.work.type);
  if (!type) throw new Error(`No case may have a type that isn't there, such as ${one.work.type}`);
  const steps = workflowOf(type, one.work, one.users ?? []);
  const { stages, counted: _, ...status } = stagedStatus(type, one.work, steps);
  return {
    ...status,
    stages: stages.map((stage) =>
      Object.assign({}, stage, { unchosen: stage.unchosen.map(({ property }) => property.id) }),
    ),
    steps: Object.fromEntries(Array.from(steps, ([key, found]) => [key, stepAnswer(type, one.work, found)])),
  };
}

/** `disk` has what is in each file, or nothing for one that is gone. */
export function files(one: { extension: Extension; work: StagedWork; disk: Readonly<Record<string, Found | null>> }) {
  const type = stagedTypesOf(one.extension).get(one.work.type);
  if (!type) throw new Error(`No case may have a type that isn't there, such as ${one.work.type}`);
  const found = Object.entries(one.disk).flatMap(([path, file]) => (file ? [[path, file] as const] : []));
  return fileProblems({ type, work: one.work }, workflowOf(type, one.work, []), new Map(found));
}
