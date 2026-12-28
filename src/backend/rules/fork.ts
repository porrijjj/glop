import { byCharacter } from './lists.ts';
import { contentOf } from './revision.ts';
import type { StagedWork, StagedType, Step } from './shapes.ts';

/**
 * The files of everything before the split stay exactly as the origin had them. Whether they are still done follows
 * today's rules, like anywhere else.
 */
export function forkProblems(type: StagedType, { fork }: StagedWork, steps: ReadonlyMap<string, Step>): string[] {
  if (!fork) return [];
  const inherited = Object.entries(fork.inherited).toSorted(([a], [b]) => byCharacter(a, b));
  return [
    ...(type.stages.some((stage) => stage.id === fork.stage) ? [] : [`Fork: unknown stage ${fork.stage}`]),
    ...inherited.flatMap(([key, content]) => {
      const step = steps.get(key);
      if (!step) return `${key}: inherited from ${fork.origin.name} and cannot be removed; restore this step`;
      if (contentOf(step) === content) return [];
      return `${key}: inherited from ${fork.origin.name}. Fork again at this stage to edit it.`;
    }),
  ];
}
