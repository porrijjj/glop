import type { Given } from '#calls/call.ts';
import type { row } from '#calls/shapes/records.ts';
import type { Words } from './words.ts';

type Row = Given<typeof row>;

/** What a record is, where it stands and who works on it, as far as it has any of those. */
export function standing({ type, status, properties }: Row, words: Words): string {
  const { assignee, 'user-status': own } = properties;
  return [
    ...(type === undefined ? [] : [words.type(type)]),
    ...(status === undefined ? [] : [words.choice('status', status)]),
    ...(own === undefined ? [] : [words.value('user-status', own)]),
    ...(assignee === undefined ? [] : [words.value('assignee', assignee)]),
  ].join(', ');
}

/** A record in one line, which begins with what to call it in the next command. */
export function rowLine(row: Row, words: Words): string {
  const facts = standing(row, words);
  const problem = row.problems ? `. Problem: ${row.problems.first}` : '';
  return `${row.id} ${row.name}${facts === '' ? '' : ` (${facts})`}${problem}`;
}
