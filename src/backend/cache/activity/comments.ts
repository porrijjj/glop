/** What people and agents said about a record. Each reply is an event of its own. */
import type { StagedEvent, TaskEvent } from '#backend/files/events.ts';
import { commentsOf } from '#backend/files/now.ts';
import type { Placed, SavedStaged, SavedTask } from '#backend/files/read.ts';
import { type Asked, questionsIn } from '#backend/rules/comments.ts';
import { addressOf, asFile, handedIn } from '#backend/rules/files.ts';
import type { StagedWork } from '#backend/rules/shapes.ts';
import type { Setup } from '#backend/cache/setup.ts';
import type { Happening } from './event.ts';

type Answered = Placed<Extract<StagedEvent | TaskEvent, { what: 'answered' }>>;
export type Commented = Placed<Extract<StagedEvent | TaskEvent, { what: 'commented' }>>;

/** What a record calls its files now, by their path. Only those it gave a name. */
export const fileNames = ({ steps }: StagedWork): ReadonlyMap<string, string> =>
  new Map(
    steps
      .flatMap((step) => (step.live ?? []).map(asFile).concat(handedIn(step)))
      .flatMap((file) => (file.name === undefined ? [] : [[addressOf(file), file.name]])),
  );

type Asks = NonNullable<NonNullable<Happening['comment']>['question']>;

/** Every question that a record has, by the ID of the comment or the reply that asks it. */
export function questionsOf(saved: SavedStaged | SavedTask, { team }: Pick<Setup, 'team'>): ReadonlyMap<string, Asks> {
  const comments = commentsOf(saved);
  const asked: ReadonlyMap<string, Asked> = questionsIn(comments, new Set(team.map(({ id }) => id)));
  return new Map(
    comments.flatMap(({ id, question, answered = [] }): [string, Asks][] => {
      const now = asked.get(id);
      if (!now || !question) return [];
      const chosen = Map.groupBy(answered, ({ option }) => option);
      const byWhom = (option: string | null) => (chosen.get(option) ?? []).map(({ by }) => by);
      const options = question.options.map((text) => ({ text, by: byWhom(text) }));
      return [[id, { ...now, for: question.for, options, other: byWhom(null) }]];
    }),
  );
}

/** One quiet line outside the activity of its own record, where the question itself shows it. */
export function answerHappening(
  { id, at, order, who, option }: Answered,
  comment: string,
  then: Pick<Happening, 'status' | 'workflowProgress'>,
): Happening {
  const says = `Answered: ${option ?? 'Other'}`;
  return { id, at, order, who, kind: 'comment-action', says, answered: comment, ...then };
}

function wordFor({ answers, resolved }: Commented): string {
  if (answers === undefined) return 'Comment';
  if (resolved === undefined) return 'Reply';
  return resolved ? 'Resolved comment' : 'Reopened comment';
}

/** What is known about a comment that it doesn't say itself. */
interface About {
  /** The name of the step with the file it is about. */
  readonly step?: string | undefined;
  /** The name of that file. */
  readonly name?: string | undefined;
  readonly question?: Asks | undefined;
}

/** `then` is where the record stood, or that step. */
export function commentHappening(
  event: Commented,
  then: Pick<Happening, 'status' | 'workflowProgress'>,
  { step, name, question }: About,
): Happening {
  const { id, at, order, who, text, files, answers, resolved, file, edited, deleted, reactions } = event;
  const about = step === undefined ? '' : ` on ${step}`;
  // Whoever resolved a comment still did, also when what they wrote with it is gone
  const since = deleted && resolved === undefined ? ' (deleted)' : '';
  return {
    id,
    at,
    order,
    kind: (text ?? files) === undefined ? 'comment-action' : 'comment',
    says: `${wordFor(event)}${about}${since}`,
    ...(who && { who }),
    text,
    files,
    ...then,
    comment: {
      id,
      ...(answers !== undefined && { answers }),
      ...(resolved !== undefined && { resolved }),
      ...(edited && { edited }),
      ...(deleted && { deleted }),
      ...(question && { question }),
      ...(reactions && { reactions }),
      ...(file && { file: { ...file, ...(name !== undefined && { name }) } }),
    },
  };
}
