/** What the cache keeps of tasks and assets alike. */
import { type Facts, filled, type Item, type Own } from '#backend/cache/item.ts';
import { sortKey } from '#backend/cache/order.ts';
import { commentsOf } from '#backend/files/history.ts';
import type { SavedAsset, SavedTask } from '#backend/files/read.ts';
import { commentProblems, threadsOf } from '#backend/rules/comments.ts';

type Status = NonNullable<Own['row']['status']>;

/** What only a task or only an asset can say. */
interface Said extends Pick<Item, 'area' | 'row'>, Pick<Own, 'names' | 'origin'> {
  readonly type: string;
  readonly status: Status;
  /** The ID its status has in the project. */
  readonly choice: string;
  /** When it last changed, if anybody knows. */
  readonly at: number | undefined;
  readonly facts: Facts;
  /** What somebody could look for besides its name and description. */
  readonly words?: readonly string[];
  readonly steps?: readonly { readonly workflow: string }[];
  readonly problems: readonly string[];
}

/** The first and the last of some moments. */
export const spanOf = (moments: readonly number[]): readonly [number | undefined, number | undefined] =>
  moments.length === 0 ? [undefined, undefined] : [Math.min(...moments), Math.max(...moments)];

export function recordItem(saved: SavedTask | SavedAsset, said: Said): Item {
  const { id, events } = saved;
  const { name, about } = saved.text;
  const { area, type, status, choice, at, facts, words = [], row, names, origin, steps, problems } = said;
  const [created] = spanOf(events.map((event) => event.at.getTime()));
  const comments = commentsOf(saved);
  return {
    id,
    kind: 'epics' in saved.text ? 'assets' : 'tasks',
    area,
    type,
    record: id,
    name,
    order: sortKey(name),
    words: [name, about ?? '', ...words],
    facts: { ...facts, ...filled({ created, at }), status: choice },
    row: {
      place: saved.place,
      ...filled({ about: about ?? undefined, folder: 'folder' in saved ? saved.folder : '' }),
      ...row,
      problems: [...problems, ...commentProblems(comments)],
    },
    own: {
      name,
      row: {
        status,
        ...(at !== undefined && { at: new Date(at).toISOString() }),
        detail: { ...(steps && { steps }), comments: threadsOf(comments).map(({ resolved }) => ({ resolved })) },
      },
      names,
      ...(origin !== undefined && { origin }),
    },
  };
}
