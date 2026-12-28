import { commentsOf } from '#backend/files/now.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { threadsOf } from '#backend/rules/comments.ts';

const keyOf = (step: string, path: string) => JSON.stringify([step, path]);

/** Says how many open comments there are about a file of a step. */
export function openComments(saved: SavedStaged): (step: string, path: string) => number {
  const counts = new Map<string, number>();
  for (const { comment, resolved } of threadsOf(commentsOf(saved))) {
    if (!comment.file || comment.deleted || resolved) continue;
    const key = keyOf(comment.file.step, comment.file.path);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return (step, path) => counts.get(keyOf(step, path)) ?? 0;
}
