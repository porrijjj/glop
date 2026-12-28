import { stepsOf } from '#backend/cache/made/staged-facts.ts';
import { standingOf } from '#backend/cache/made/standing.ts';
import type { Now } from '#backend/cache/now.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { isOver } from '#backend/rules/category.ts';
import { categoryOfStep } from '#backend/rules/statuses.ts';

/** The steps of a record that a user still has to do, also while its extension is missing. */
export function stepsLeft({ setup, look }: Now, work: SavedStaged, user: string): string[] {
  const standing = standingOf(work, { ...setup.extensionOf(work.stagedType), setup }, { look });
  return Array.from(stepsOf(standing, setup)).flatMap(([key, { workflowProgress, by }]) =>
    by === user && !isOver(categoryOfStep(workflowProgress)) ? key : [],
  );
}
