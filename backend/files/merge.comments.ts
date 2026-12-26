/** What two people do to one comment at the same time. */
import type { Merged } from './merge.asked.ts';
import type { Row } from './merge.rows.ts';
import { both, saving, who } from './merge.work.ts';
import * as samples from './sample.ts';

const edit = (text: string) =>
  saving((all, { milk, said }) => {
    all.happened('tasks', milk.place, { what: 'comment edited', who, comment: said, text });
  });
const remove = saving((all, { milk, said }) => {
  all.happened('tasks', milk.place, { what: 'comment deleted', who, comment: said });
});
const answer = saving((all, { milk, said }) => {
  all.happened('tasks', milk.place, { what: 'commented', who, answers: said, text: 'Two.' });
});

/** The words of each, and what became of it. */
const comments = (sample: Merged) =>
  samples
    .read({ ...sample, eggs: sample.milk }, sample.merged)
    .task?.events.flatMap((event) => (event.what === 'commented' ? [[event.text, event.edited, event.deleted]] : []));

export const COMMENTS: readonly Row[] = [
  {
    name: 'of two edits of a comment the later one counts',
    one: edit('Cold?'),
    other: edit('Whole?'),
    after: comments,
    is: [['Whole?', true, undefined]],
  },
  {
    name: 'a deleted comment stays deleted when somebody edits and answers it later',
    one: remove,
    other: both(edit('Cold?'), answer),
    after: comments,
    is: [
      [undefined, undefined, true],
      ['Two.', undefined, undefined],
    ],
  },
];
