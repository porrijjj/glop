/** What is wrong with what a task says of its files, its own and those in its comments. */
import { commentsOf } from '#backend/files/history.ts';
import type { SavedTask } from '#backend/files/read.ts';
import { asFile } from '#backend/rules/files.ts';
import { infoProblems } from '#backend/rules/info.ts';

export function filesProblems(saved: SavedTask): string[] {
  const { name, files } = saved.text;
  const all = [...files, ...commentsOf(saved).flatMap((comment) => comment.files ?? [])];
  return infoProblems(
    all.map((file) => ({ place: name, file: asFile(file) })),
    { kind: 'task', definedBy: 'a task', properties: [] },
  );
}
