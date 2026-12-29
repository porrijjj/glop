/** Who made the files of a step, so they can't review them. */
import { contentOf } from './files.ts';
import type { FileOfStep, GivenStatus, Who } from './shapes.ts';
import { isSame, unclear, type User } from './team.ts';

export interface Made {
  /** Whoever attached one of the files it has. */
  readonly attached: readonly Who[];
  /** Whoever first set it to In review with something in a file. They answer for that, since nobody else can have changed it. */
  readonly asked: readonly { readonly who: Who; readonly content: string }[];
  /** The fingerprint of the files that were last set to In review. */
  readonly locked?: string;
}

/** Everyone who made these files. Somebody can attach one that another one then works on, and both made it. */
export function makersOf({ attached, asked }: Made, files: readonly FileOfStep[]): Who[] {
  const now = new Set(files.map(contentOf));
  return [...attached, ...asked.flatMap(({ who, content }) => (now.has(content) ? [who] : []))];
}

export const isMaker = (team: readonly User[], makers: readonly Who[], name: string): boolean =>
  makers.some(({ by }) => isSame(team, name, by));

/** Whose name could be that of several users, or who reviewed what they made. Nobody can say that such a review counts. */
export function reviewerProblems(team: readonly User[], { who, kind, makers }: GivenStatus): string[] {
  if (!who || kind === undefined) return [];
  const [problem] = [who, ...makers].flatMap(({ by }) => unclear(team, by));
  if (problem !== undefined) return [problem];
  return isMaker(team, makers, who.by) ? ['maker cannot review their own work'] : [];
}
