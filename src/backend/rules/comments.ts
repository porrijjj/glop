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
  readonly who?: { readonly by: string };
  readonly text?: string;
  readonly files?: readonly unknown[];
  readonly deleted?: true;
  /** The replies it offers. */
  readonly buttons?: readonly string[];
}

/** Whether somebody has answered what was said with reply buttons. */
export type Response = 'awaiting' | 'answered';

interface Thread<Of> {
  readonly comment: Of;
  readonly replies: readonly Of[];
  readonly resolved: boolean;
  /** The newest comment or reply with reply buttons, while the comment is open. Whatever asked before that is over. */
  readonly asked?: { readonly id: string; readonly response: Response };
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

/**
 * What answers it is something that anybody else said, or one of the replies it offers, whoever chose that: an agent
 * can write in the name of the person it works for.
 */
const isAnswer = ({ who, buttons = [] }: Comment, { who: other, text, files, deleted }: Comment): boolean =>
  !deleted && (text ?? files) !== undefined && (other?.by !== who?.by || buttons.includes(text ?? ''));

function askedIn(thread: readonly Comment[]): Thread<Comment>['asked'] {
  const at = thread.findLastIndex(({ buttons, deleted }) => buttons !== undefined && !deleted);
  const asking = thread[at];
  if (!asking) return undefined;
  const isAnswered = thread.slice(at + 1).some((reply) => isAnswer(asking, reply));
  return { id: asking.id, response: isAnswered ? 'answered' : 'awaiting' };
}

/** Each comment with its replies, all in the order they are given in. The last answer that says so decides whether it is resolved. */
export function threadsOf<Of extends Comment>(comments: readonly Of[]): Thread<Of>[] {
  const byAnswered = Map.groupBy(comments, (one) => one.answers ?? '');
  return (byAnswered.get('') ?? []).map((comment) => {
    const replies = byAnswered.get(comment.id) ?? [];
    const resolved = replies.findLast((one) => one.resolved !== undefined)?.resolved ?? false;
    const asked = resolved ? undefined : askedIn([comment, ...replies]);
    return Object.assign({ comment, replies, resolved }, asked && { asked });
  });
}
