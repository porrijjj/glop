/** The comments on a file, and what somebody is about to add to them. */
import type { ReactNode } from 'react';
import type { Comment, Spot } from '#calls/shapes/activity.ts';
import type { Pin } from '#page/pieces/file-type.ts';

export interface Talk {
  readonly comments: readonly Comment[];
  /** Draws one with its replies. What it points at stands before when it was written. */
  readonly draw: (comment: Comment, spot?: string) => ReactNode;
  /** Gives back whether it was sent. Left out where nobody can write. */
  readonly add?: (text: string, spot?: Spot) => Promise<boolean>;
  /** What stands in the place of the box until somebody can write. */
  readonly asks?: ReactNode;
  /** It is on its way. */
  readonly sending: boolean;
  /** Why the last one was not. */
  readonly failed?: string | undefined;
  /** What is written so far, and what it is about. */
  readonly text: string;
  readonly write: (text: string) => void;
  readonly spot: Spot | undefined;
  readonly hold: (spot?: Spot) => void;
  /** The one somebody chose, whose spot the file goes to. */
  readonly chosen: string | undefined;
  readonly choose: (id?: string) => void;
}

/** The pin of what somebody is about to say. */
export const DRAFT = 'draft';

/** Each has its number here and in the file, the resolved ones after all others. */
export const numbered = (comments: readonly Comment[]) =>
  comments
    .toSorted((a, b) => Number(a.resolved) - Number(b.resolved))
    .map((comment, i) => ({ comment, number: String(i + 1) }));

/** A resolved comment leaves the file, and is back in it while somebody has chosen it. */
export function pinsOf(comments: readonly Comment[] = [], spot?: Spot, chosen?: string): Pin[] {
  const pins = numbered(comments).flatMap(({ comment: { id, file, resolved, text = '' }, number }) =>
    file?.spot && (!resolved || id === chosen) ? [{ id, number, text, spot: file.spot, resolved }] : [],
  );
  return spot ? [...pins, { id: DRAFT, number: '+', text: 'New comment', spot, resolved: false }] : pins;
}
