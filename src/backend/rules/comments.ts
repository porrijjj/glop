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
  readonly question?: { readonly for: readonly string[] };
  readonly deleted?: true;
  readonly cleared?: true;
  readonly answered?: readonly { readonly by: string }[];
}

/** How far a question is. Only while it is awaiting does anybody still have to answer it. */
type Stands = 'awaiting' | 'answered' | 'unanswered';

/** A question as it is now. */
export interface Asked {
  readonly stands: Stands;
  /** Of those it is for: whoever has not answered. None once it is answered. */
  readonly missing: readonly string[];
  /** Whether anybody can answer it, or change their answer. */
  readonly isOpen: boolean;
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
    const resolved = replies.findLast((one) => one.resolved !== undefined)?.resolved ?? false;
    return { comment, replies, resolved };
  });
}

/**
 * Anybody can answer, but only those it is for count, and nobody waits for one who left the team. Once it `isOver`, it keeps
 * the answers it has.
 */
function askedIn({ question, answered = [] }: Comment, isOver: boolean, team: ReadonlySet<string>): Asked | undefined {
  if (!question) return undefined;
  const answers = new Set(answered.map(({ by }) => by));
  const others = question.for.filter((one) => !answers.has(one));
  const missing = others.filter((one) => team.has(one));
  if (missing.length === 0 && others.length < question.for.length)
    return { stands: 'answered', missing, isOpen: !isOver };
  if (missing.length === 0) return { stands: 'unanswered', missing: others, isOpen: false }; // all of them left
  return { stands: isOver ? 'unanswered' : 'awaiting', missing, isOpen: !isOver };
}

/** Every question in these comments and their replies, by the ID of what asks it. `team` has the IDs of all who are on it. */
export function questionsIn(comments: readonly Comment[], team: ReadonlySet<string>): ReadonlyMap<string, Asked> {
  return new Map(
    threadsOf(comments).flatMap(({ comment, replies, resolved }) =>
      [comment, ...replies].flatMap((one): [string, Asked][] => {
        const asked = askedIn(one, resolved || comment.deleted === true || one.cleared === true, team);
        return asked ? [[one.id, asked]] : [];
      }),
    ),
  );
}
