/** What the cache keeps of tasks and assets alike. */
import { type Facts, filled, type Item, type Own } from '#backend/cache/item.ts';
import { extensionsIn } from '#backend/cache/missing.ts';
import { sortKey } from '#backend/cache/order.ts';
import { commentsOf } from '#backend/files/now.ts';
import type { SavedAsset, SavedTask } from '#backend/files/read.ts';
import { type Sentence } from '#backend/rules/sentence.ts';
import { commentProblems, threadsOf } from '#backend/rules/comments.ts';

type Status = NonNullable<Own['row']['status']>;

/** What only a task or only an asset can say. */
interface Said extends Pick<Item, 'row'>, Pick<Own, 'names' | 'refers' | 'origin'> {
  readonly type: string;
  readonly status: Status;
  /** The ID its status has in the project. */
  readonly choice: string;
  readonly facts: Facts;
  /** What somebody could look for besides its name and description. */
  readonly words?: readonly string[];
  /** How far each step is, with the user who works on it. */
  readonly steps?: readonly { readonly workflow: string; readonly by?: string }[];
  readonly problems: readonly Sentence[];
}

export function recordItem(saved: SavedTask | SavedAsset, said: Said): Item {
  const { id, kind, events } = saved;
  const { name, about } = saved.text;
  const { type, status, choice, facts, words = [], row, names, refers = [], origin, steps, problems } = said;
  const [created, at] = [events.at(0), events.at(-1)].map((event) => event?.at.getTime());
  const comments = commentsOf(saved);
  const extensions = extensionsIn([saved.text.type, ...Object.keys(saved.text.properties)]);
  return {
    id,
    kind,
    type,
    record: id,
    name,
    order: sortKey(name),
    words: [name, about ?? '', ...words],
    facts: { ...facts, ...filled({ created, at }), status: choice },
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
      names,
      ...(refers.length > 0 && { refers }),
      ...(origin !== undefined && { origin }),
    },
  };
}
