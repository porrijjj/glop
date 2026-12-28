/** Who made the files of a step, so they can't review them. */
import type { Who } from './shapes.ts';
import { isSame, type User } from './team.ts';

export interface Made {
  /** Whoever attached one of the files it has. */
  readonly attached: readonly Who[];
  /** Every time somebody set it to In review, with the fingerprint of the files it had then. */
  readonly asked: readonly { readonly who: Who; readonly files: string }[];
}

/** One person can attach files that another one worked on and set to In review, and then both made them. */
export const makersOf = ({ attached, asked }: Made, files: string): Who[] => [
  ...attached,
  ...asked.filter((one) => one.files === files).map(({ who }) => who),
];

export const isMaker = (team: readonly User[], makers: readonly Who[], name: string): boolean =>
  makers.some(({ by }) => isSame(team, name, by));
