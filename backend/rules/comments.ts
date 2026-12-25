import type { Formats } from './formats.ts';
import { byCharacter } from './lists.ts';

/** All that the rules ask of a comment. */
type Comment = Pick<Formats['comment'], 'at' | 'answers' | 'resolved'> & { readonly id: string };

interface Thread<Of> {
  readonly comment: Of;
  readonly replies: readonly Of[];
  readonly resolved: boolean;
}

/** Oldest first. Two of the same moment are in the order of their IDs. */
export const inOrder = <Of extends Comment>(comments: readonly Of[]): Of[] =>
  comments.toSorted((a, b) => Date.parse(a.at) - Date.parse(b.at) || byCharacter(a.id, b.id));

/** A reply answers the first comment of a thread, and never another reply. */
export function commentProblems(comments: readonly Comment[]): string[] {
  const first = new Set(comments.filter((one) => one.answers === undefined).map((one) => one.id));
  return comments
    .toSorted((a, b) => byCharacter(a.id, b.id))
    .flatMap(({ id, answers }) =>
      answers === undefined || first.has(answers)
        ? []
        : `Comment ${id}: comment ${answers}, which it answers, is not there`,
    );
}

/** Each comment with its replies. The last answer that says so decides whether it is resolved. */
export function threadsOf<Of extends Comment>(comments: readonly Of[]): Thread<Of>[] {
  const byAnswered = Map.groupBy(inOrder(comments), (one) => one.answers ?? '');
  return (byAnswered.get('') ?? []).map((comment) => {
    const replies = byAnswered.get(comment.id) ?? [];
    return { comment, replies, resolved: replies.findLast((one) => one.resolved !== undefined)?.resolved ?? false };
  });
}
