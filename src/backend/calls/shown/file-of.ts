import type { Now } from '#backend/cache/now.ts';
import type { EventRow } from '#backend/cache/stored.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { Given } from '#calls/call.ts';
import type { comment as shape } from '#calls/shapes/activity.ts';
import { shownSmall } from './cover.ts';
import { filesOf } from './files-of.ts';
import { jsonOf } from './results.ts';

type Comment = Given<typeof shape>;

/** The file that a comment is about, and where in it. */
export function fileOf(now: Now, { file }: NonNullable<EventRow['comment']>, record: string): Partial<Comment> {
  if (!file) return {};
  const { step, path, name, sha256, spot } = file;
  const files = filesOf(now, record);
  const state = isAddress(path) ? undefined : files.since(path, sha256);
  const place = files.placeOf(path);
  const called = shownSmall(now, { path: place, ...(name !== undefined && { name }) }).name;
  return {
    file: { step, path: place, name: called, mark: sha256, ...(spot && { spot: jsonOf(spot) }) },
    ...(state && { state }),
  };
}
