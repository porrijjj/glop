import { definitions } from './definitions.ts';
import { byCharacter, idsOf } from './lists.ts';

const commented = new Set(idsOf(definitions.types.filter(({ comments }) => comments)));

/** Whether people comment on records of this type. */
export const hasComments = (type: string): boolean => commented.has(type);

/** All that the rules ask of a comment. */
interface Comment {
  readonly id: string;
  /** The comment it replies to. */
  readonly answers?: string;
  /** What a reply says about its thread. */
  readonly resolved?: boolean;
}

interface Thread<Of> {
  readonly comment: Of;
  readonly replies: readonly Of[];
  readonly resolved: boolean;
}

/** A reply answers the first comment of a thread, and never another reply. */
export function commentProblems(comments: readonly Comment[]): string[] {
  const first = new Set(comments.filter((one) => one.answers === undefined).map((one) => one.id));
  return comments
    .toSorted((a, b) => byCharacter(a.id, b.id))
    .flatMap(({ id, answers }) =>
      answers === undefined || first.has(answers) ? [] : `Comment ${id}: parent comment ${answers} was not found`,
    );
}

/** Each comment with its replies, all in the order they are given in. The last answer that says so decides whether it is resolved. */
export function threadsOf<Of extends Comment>(comments: readonly Of[]): Thread<Of>[] {
  const byAnswered = Map.groupBy(comments, (one) => one.answers ?? '');
  return (byAnswered.get('') ?? []).map((comment) => {
    const replies = byAnswered.get(comment.id) ?? [];
    return { comment, replies, resolved: replies.findLast((one) => one.resolved !== undefined)?.resolved ?? false };
  });
}
