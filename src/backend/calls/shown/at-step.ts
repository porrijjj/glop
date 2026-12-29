import type { StagedType, Step } from '#backend/rules/shapes.ts';

/** The options of a command that is about this step. The only stage of a type needs none. */
export const atStep = ({ stages }: StagedType, { stage, part }: Pick<Step, 'stage' | 'part'>): string[] => [
  ...(stages.length === 1 && part === undefined ? [] : [`--stage ${stage}`]),
  ...(part === undefined ? [] : [`--part ${part}`]),
];
