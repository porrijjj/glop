/** What the rules say about a record and what comes with it. */
import { stagedTypesOf } from '#backend/rules/staged-type.ts';
import { stagedStatus } from '#backend/rules/staged.ts';
import { fileProblems, type Found } from '#backend/rules/disk.ts';
import type { StagedWork, Extension } from '#backend/rules/shapes.ts';
import { workflowOf } from '#backend/rules/steps.ts';
import type { User } from '#backend/rules/team.ts';
import { stepAnswer } from './step.ts';

/** Where a record and each of its steps stand. */
export function asset(one: { extension: Extension; asset: StagedWork; users?: readonly User[] }) {
  const type = stagedTypesOf(one.extension).get(one.asset.type);
  if (!type) throw new Error(`No case may have an asset type that isn't there, such as ${one.asset.type}`);
  const steps = workflowOf(type, one.asset, one.users ?? []);
  const { stages, counted: _, ...status } = stagedStatus(type, one.asset, steps);
  return {
    ...status,
    stages: stages.map((stage) =>
      Object.assign({}, stage, { unchosen: stage.unchosen.map(({ property }) => property.id) }),
    ),
    steps: Object.fromEntries(Array.from(steps, ([key, found]) => [key, stepAnswer(type, one.asset, found)])),
  };
}

/** `disk` has what is in each file, or nothing for one that is gone. */
export function files(one: { extension: Extension; asset: StagedWork; disk: Readonly<Record<string, Found | null>> }) {
  const type = stagedTypesOf(one.extension).get(one.asset.type);
  if (!type) throw new Error(`No case may have an asset type that isn't there, such as ${one.asset.type}`);
  const found = Object.entries(one.disk).flatMap(([path, file]) => (file ? [[path, file] as const] : []));
  return fileProblems({ type, work: one.asset }, workflowOf(type, one.asset, []), new Map(found));
}
