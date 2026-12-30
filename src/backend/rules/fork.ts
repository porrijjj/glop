import { fingerprintOf } from './fingerprint.ts';
import { byCharacter } from './lists.ts';
import type { StagedWork, StagedType, Step } from './shapes.ts';

/**
 * The files of everything before the split stay exactly as the origin had them. Whether they are still done follows
 * today's rules, like anywhere else.
 */
export function inheritedProblem({ fork }: StagedWork, key: string, step: Step | undefined): string | undefined {
  if (!fork || !(key in fork.fixed)) return undefined;
  const { name } = fork.origin;
  if (!step) return `${key}: inherited from ${name} and cannot be removed; restore this step`;
  if (fingerprintOf(step) === (fork.fixed[key] ?? fingerprintOf({}))) return undefined;
  return `${key}: inherited from ${name}, so its files cannot change. Fork ${name} again at this stage to edit this step, or restore the original files to keep this fork.`;
}

export function forkProblems(type: StagedType, work: StagedWork, steps: ReadonlyMap<string, Step>): string[] {
  const { fork } = work;
  if (!fork) return [];
  const inherited = Object.keys(fork.fixed).toSorted(byCharacter);
  return [
    ...(type.stages.some((stage) => stage.id === fork.stage) ? [] : [`Fork: unknown stage ${fork.stage}`]),
    ...inherited.flatMap((key) => inheritedProblem(work, key, steps.get(key)) ?? []),
  ];
}
