/** Comments on the picture and on records, which can be answered and added to until the server stops. */
import type { Comment, Reply } from '#calls/shapes/activity.ts';
import { commentId, mark, path as anyPath, propertyId, recordId, stepId } from '#calls/shapes/ids.ts';
import type { Answers, Question } from './server.ts';
import type { World } from './world.ts';

export const MARK = mark.parse('a'.repeat(64));
const step = stepId.parse('reference');

const about = { step, path: anyPath.parse('files/picture.png'), name: 'Harbor at night', mark: MARK };

const said = (id: string, at: string, user: string) => ({
  id: commentId.parse(id),
  at: `2026-03-${at}:00.000Z`,
  who: { user: recordId.parse(user), info: { [propertyId.parse('agent-harness')]: 'Codex' } },
});

const first = (user: string): Comment[] => [
  {
    ...said('b2b2b2b2b2', '07T17:30', user),
    text: 'Let the light of the window fall on the water.',
    file: { ...about, spot: { box: [0.25, 0.375, 0.1, 0.12] } },
    resolved: false,
    replies: [],
  },
  {
    ...said('c3c3c3c3c3', '07T17:35', user),
    text: 'The sky could be darker.',
    file: about,
    resolved: false,
    replies: [],
  },
  {
    ...said('d4d4d4d4d4', '05T16:00', user),
    text: 'Is this the full moon?',
    file: { ...about, spot: { box: [0.78, 0.22, 0, 0] } },
    state: 'changed',
    resolved: true,
    replies: [{ ...said('f5f5f5f5f5', '05T18:00', user), text: 'Yes, as in the story.', resolved: true }],
  },
];

type Signed = Pick<Question<'reply'>, 'by' | 'id' | 'text'>;

/** `user` is whoever wrote the first ones. */
export function commentsBy(user: string) {
  let all = first(user);
  let count = 0;
  const now = ({ by, id, text }: Signed): Reply => {
    count += 1;
    return {
      id: id ?? commentId.parse(String(2222222222 + count).replaceAll(/[01]/gu, '9')),
      at: new Date(Date.UTC(2026, 2, 13) + count * 60_000).toISOString(),
      ...(by !== undefined && { who: { user: recordId.parse(by), info: {} } }),
      ...(text !== undefined && { text }),
    };
  };
  const add = ({ on, ...signed }: Question<'comment'>) => {
    const comment: Comment = {
      ...now(signed),
      ...(on && { file: { ...about, path: on.path, ...(on.spot && { spot: { ...on.spot } }) } }),
      resolved: false,
      replies: [],
    };
    all = [...all, comment];
    return comment;
  };
  const answer = ({ comment: id, ...signed }: Question<'reply'>, resolved?: boolean) => {
    const comment = all.find((one) => one.id === id);
    if (!comment) throw new Error('This comment is no longer there.');
    const reply = { ...now(signed), ...(resolved !== undefined && { resolved }) };
    const answered = { ...comment, resolved: resolved ?? comment.resolved, replies: [...comment.replies, reply] };
    all = all.map((one) => (one === comment ? answered : one));
    return answered;
  };
  /** Changes one of them, or a reply to one. */
  const change = (id: string, to: <One extends Reply>(one: One) => One | Omit<One, 'text' | 'files'>) => {
    const comment = all.find((one) => one.id === id || one.replies.some((reply) => reply.id === id));
    if (!comment) throw new Error('This comment is no longer there.');
    const replies = comment.replies.map((reply) => (reply.id === id ? to(reply) : reply));
    const changed: Comment = { ...(comment.id === id ? to(comment) : comment), replies };
    all = all.map((one) => (one === comment ? changed : one));
    return changed;
  };
  return {
    of: { record: recordId.parse('lantern'), step },
    all: () => all.filter(({ file }) => file),
    add,
    answer,
    change,
  };
}

/** What is asked about comments. `put` gives the version of the project with one that is new or changed. */
export function saidIn(comments: ReturnType<typeof commentsBy>, put: (comment: Comment, record?: string) => string) {
  const saved = (comment: Comment, record?: string) => ({ comment, version: put(comment, record) });
  return {
    comment: (question) => saved(comments.add(question), question.on ? undefined : question.name),
    reply: (question) => saved(comments.answer(question)),
    resolve: (question) => saved(comments.answer(question, true)),
    reopen: (question) => saved(comments.answer(question, false)),
    editComment: ({ comment, text }) => saved(comments.change(comment, (one) => ({ ...one, text, edited: true }))),
    deleteComment: ({ comment }) =>
      saved(comments.change(comment, ({ text: _text, files: _files, ...one }) => ({ ...one, deleted: true }))),
  } satisfies Partial<Answers>;
}

/** A comment on a record is in its log, and is there as it is now. */
export function told({ events, ...world }: World, comment: Comment, record?: string): World {
  const isIt = (event: World['events'][number]) => event.comment?.id === comment.id;
  if (events.some(isIt)) return { ...world, events: events.map((one) => (isIt(one) ? { ...one, comment } : one)) };
  if (record === undefined) return { ...world, events };
  return { ...world, events: [{ ...comment, id: `said/${comment.id}`, record, says: 'Comment', comment }, ...events] };
}
