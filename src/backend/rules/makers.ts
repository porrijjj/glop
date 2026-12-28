/** Who made the files of a step, so they can't review them. */
import type { GivenStatus, Who } from './shapes.ts';
import { isSame, unclear, type User } from './team.ts';

export interface Made {
  /** Whoever attached one of the files it has. */
  readonly attached: readonly Who[];
  /** Every time somebody set it to In review, with the fingerprint of the files it had then. */
  readonly asked: readonly { readonly who?: Who; readonly files: string }[];
}

/** One person can attach files that another one worked on and set to In review, and then both made them. */
export const makersOf = ({ attached, asked }: Made, files: string): Who[] => [
  ...attached,
  ...asked.flatMap(({ who, files: own }) => (own === files && who ? [who] : [])),
];

export const isMaker = (team: readonly User[], makers: readonly Who[], name: string): boolean =>
  makers.some(({ by }) => isSame(team, name, by));

/** Whose name could be that of several users, or who reviewed what they made. Nobody can say that such a review counts. */
export function reviewerProblems(team: readonly User[], { who, kind, makers }: GivenStatus): string[] {
  if (!who || kind === undefined) return [];
  const [problem] = [who, ...makers].flatMap(({ by }) => unclear(team, by));
  if (problem !== undefined) return [problem];
  return isMaker(team, makers, who.by) ? ['maker cannot review their own work'] : [];
}
