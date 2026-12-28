import type { show as definition } from '#calls/show.ts';
import type { Answers } from './does.ts';
import { oneComment } from './shown/one-comment.ts';
import { wholeRecord } from './shown/whole-record.ts';

export const show: Answers<typeof definition> = (now, { comment, ...takes }) =>
  comment === undefined ? wholeRecord(now, takes) : oneComment(now, takes.name, comment);
