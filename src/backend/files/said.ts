/** Every comment and answer as it is now. Nothing after this can still see the words of a deleted one, or what an edited one said before. */
import type { AssetEvent, OfComment, SavedAssetEvent, SavedTaskEvent, TaskEvent } from './events.ts';
import type { Placed } from './read.ts';
import { calledOf } from './who.ts';

type Saved = Placed<SavedAssetEvent | SavedTaskEvent>;
type Said = Extract<Saved, { what: 'commented' }>;
type Answered = Extract<Saved, { what: 'answered' }>;

const CHANGES: Readonly<Record<OfComment, true>> = {
  'comment edited': true,
  'comment deleted': true,
  'answer deleted': true,
  'question cleared': true,
};

/** Whether somebody can choose that. A comment that asks nothing, or isn't there any more, offers nothing. */
const offers = (question: Said['question'], option: string | null): boolean =>
  option === null ? question?.other === true : question?.options.includes(option) === true;

/** The same for all answers that one user has given to a question. */
const answerOf = ({ comment, who }: Pick<Answered, 'comment' | 'who'>) => `${comment} ${calledOf(who)}`;

/** What was done to comments since. A deleted one stays deleted, whatever else happened to it on another branch. */
class Since {
  readonly #edits = new Map<string, string>();
  readonly #deleted = new Set<string>();
  readonly #cleared = new Set<string>();
  /** The event with the answer that each user has now, by the question and them. */
  readonly #answers = new Map<string, string>();

  constructor(events: readonly Saved[]) {
    const questions = new Map(
      events.flatMap((event) => (event.what === 'commented' ? [[event.id, event.question]] : [])),
    );
    for (const event of events)
      if (event.what === 'comment edited') this.#edits.set(event.comment, event.text);
      else if (event.what === 'comment deleted') this.#deleted.add(event.comment);
      else if (event.what === 'question cleared') this.#cleared.add(event.comment);
      else if (event.what === 'answered' && offers(questions.get(event.comment), event.option))
        this.#answers.set(answerOf(event), event.id);
      else if (event.what === 'answer deleted') this.#answers.delete(answerOf(event));
  }

  counts(event: Answered): boolean {
    return !this.#deleted.has(event.comment) && this.#answers.get(answerOf(event)) === event.id;
  }

  now(one: Said): object {
    if (this.#deleted.has(one.id)) {
      const { text: _, files: _files, question: _question, ...rest } = one;
      return { ...rest, deleted: true };
    }
    const text = this.#edits.get(one.id);
    return {
      ...one,
      ...(text !== undefined && { text, edited: true }),
      ...(one.question && this.#cleared.has(one.id) && { cleared: true }),
    };
  }
}

export function saidNow(events: readonly Placed<SavedTaskEvent>[]): Placed<TaskEvent>[];
export function saidNow(events: readonly Placed<SavedAssetEvent>[]): Placed<AssetEvent>[];
/** Of several edits or answers of one user the last one counts. */
export function saidNow(events: readonly Saved[]): unknown[] {
  const since = new Since(events);
  return events.flatMap((event) => {
    if (event.what in CHANGES || (event.what === 'answered' && !since.counts(event))) return [];
    return [event.what === 'commented' ? since.now(event) : event];
  });
}
