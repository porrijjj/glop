/** What is wrong with the files that work without stages lists, its own and those in its comments. */
import { commentsOf } from '#backend/files/now.ts';
import type { SavedByHand } from '#backend/files/read.ts';
import { asFile } from '#backend/rules/files.ts';
import { infoProblems } from '#backend/rules/info.ts';

export function filesProblems(saved: SavedByHand): string[] {
  const { name, files } = saved.text;
  const all = [...files, ...commentsOf(saved).flatMap((comment) => comment.files ?? [])];
  return infoProblems(
    all.map((file) => ({ place: name, file: asFile(file) })),
    { kind: 'record', definedBy: 'a record without stages', properties: [] },
  );
}
