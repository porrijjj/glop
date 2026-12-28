/** What the cache keeps of tasks and assets alike. */
import { type Facts, filled, type Item, type Own } from '#backend/cache/item.ts';
import { extensionsIn } from '#backend/cache/named-extensions.ts';
import { sortKey } from '#backend/cache/order.ts';
import type { Setup } from '#backend/cache/setup.ts';
import { commentsOf } from '#backend/files/now.ts';
import type { SavedAsset, SavedTask } from '#backend/files/read.ts';
import { valuesOf } from '#backend/files/values.ts';
import { type Sentence } from '#backend/rules/sentence.ts';
import { commentProblems, threadsOf } from '#backend/rules/comments.ts';
import { addedFacts, addedWords, namesIn, parentsOf, refersOf, type Whose } from './property-facts.ts';

type Status = NonNullable<Own['row']['status']>;

/** What only a task or only an asset can say. */
interface Said extends Pick<Item, 'row'>, Pick<Own, 'origin'> {
  readonly type: string;
  /** What it sits under besides what its properties say. */
  readonly names: Own['names'];
  readonly status: Status;
  /** The ID its status has in the project. */
  readonly choice: string;
  /** Besides what its properties say. */
  readonly facts: Facts;
  /** How far each step is, with the user who works on it. */
  readonly steps?: readonly { readonly workflow: string; readonly by?: string }[];
  readonly problems: readonly Sentence[];
}

export function recordItem(saved: SavedTask | SavedAsset, said: Said, setup: Setup): Item {
  const { id, kind, events } = saved;
  const { name, about } = saved.text;
  const { type, status, choice, facts, row, names, origin, steps, problems } = said;
  const [created, at] = [events.at(0), events.at(-1)].map((event) => event?.at.getTime());
  const comments = commentsOf(saved);
  const values = valuesOf(saved);
  const whose: Whose = { type, ...(kind === 'assets' && { subtype: saved.text.type }) };
  const refers = refersOf(values, whose, setup);
  const extensions = extensionsIn([saved.text.type, ...namesIn(values, setup.properties)]);
  return {
    id,
    kind,
    type,
    record: id,
    name,
    order: sortKey(name),
    words: [name, about ?? '', ...addedWords(values, whose, setup)],
    facts: { ...addedFacts(values, whose, setup), ...facts, ...filled({ created, at }), status: choice },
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
      names: { ...parentsOf(values, whose, setup), ...names },
      ...(refers.length > 0 && { refers }),
      ...(origin !== undefined && { origin }),
    },
  };
}
