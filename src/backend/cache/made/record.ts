/** What the cache keeps of all work. */
import { type Facts, filled, type Item, kindOfWork, type Own } from '#backend/cache/item.ts';
import { extensionsIn } from '#backend/cache/named-extensions.ts';
import { sortKey } from '#backend/cache/order.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { commentsOf } from '#backend/files/now.ts';
import type { SavedRecord } from '#backend/files/read.ts';
import { valuesOf } from '#backend/files/values.ts';
import { type Sentence } from '#backend/rules/sentence.ts';
import { commentProblems, threadsOf } from '#backend/rules/comments.ts';
import { addedFacts, addedWords, namesIn, parentsOf, refersOf, subtypeFacts } from './property-facts.ts';

type Status = NonNullable<Own['row']['status']>;

/** What only work without stages or only a record with stages can say. */
interface Said extends Pick<Item, 'row'>, Pick<Own, 'uses'> {
  /** The users who have the next move. */
  readonly assignees: readonly string[];
  readonly status: Status;
  /** The ID its status has in the project. */
  readonly choice: string;
  /** Besides what its properties say. */
  readonly facts?: Facts;
  /** How far each step is, with the user who works on it. */
  readonly steps?: readonly { readonly workflowProgress: string; readonly by?: string }[];
  readonly problems: readonly Sentence[];
}

export function recordItem(saved: SavedRecord, said: Said, setup: Setup): Item {
  const { id, type, subtype, events } = saved;
  const { name, about } = saved.text;
  const { status, choice, facts, row, assignees, uses, steps, problems } = said;
  const [created, at] = [events.at(0), events.at(-1)].map((event) => event?.at.getTime());
  const comments = commentsOf(saved);
  const values = valuesOf(saved);
  const written = comments.map(({ text, deleted }) => (deleted ? undefined : text));
  const refers = refersOf(values, saved, setup, [about ?? '', ...written]);
  const extensions = extensionsIn([type, subtype ?? '', ...namesIn(values, setup.properties)]);
  return {
    id,
    kind: kindOfWork(type),
    type,
    record: id,
    name,
    order: sortKey(name),
    words: [name, about ?? '', ...addedWords(values, saved, setup)],
    facts: {
      ...addedFacts(values, saved, setup),
      ...subtypeFacts(saved, setup.collections.subtypes.get(type)),
      ...facts,
      ...filled({ created, at }),
      status: choice,
    },
    row: {
      place: saved.place,
      ...filled({ about: about ?? undefined, folder: 'folder' in saved ? saved.folder : saved.place }),
      ...row,
      ...(extensions.length > 0 && { extensions }),
      problems: [...problems, ...commentProblems(comments)],
    },
    own: {
      name,
      row: {
        status,
        ...(at !== undefined && { at: new Date(at).toISOString() }),
        detail: {
          ...(steps && { steps }),
          comments: threadsOf(comments).flatMap(({ comment, resolved }) => (comment.deleted ? [] : { resolved })),
        },
      },
      names: { ...parentsOf(values, saved, setup), assignee: { of: 'user', all: assignees } },
      ...(refers.length > 0 && { refers }),
      ...(uses && { uses }),
    },
  };
}
