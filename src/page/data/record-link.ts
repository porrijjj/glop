import type { CommentId, RecordId } from '#calls/shapes/ids.ts';
import { linkTo } from '#calls/shapes/record-link.ts';
import { useProject } from './project.ts';

/** Makes the record link of a record in this project, or of a comment on it. */
export function useRecordLink() {
  const { id: project } = useProject();
  return (record: RecordId, name = '', comment?: CommentId) => linkTo({ project, record, comment }, name);
}
