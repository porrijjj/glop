/** Every comment as it is now. Nothing after this can still see the words of a deleted one, or what an edited one said before. */
import type { AssetEvent, SavedAssetEvent, SavedTaskEvent, TaskEvent } from './events.ts';
import type { Placed } from './read.ts';

type Said = Placed<Extract<SavedAssetEvent | SavedTaskEvent, { what: 'commented' }>>;

export function saidNow(events: readonly Placed<SavedTaskEvent>[]): Placed<TaskEvent>[];
export function saidNow(events: readonly Placed<SavedAssetEvent>[]): Placed<AssetEvent>[];
/** A deleted one stays deleted, whatever else happened to it on another branch. Of several edits the last one counts. */
export function saidNow(events: readonly Placed<SavedTaskEvent | SavedAssetEvent>[]): unknown[] {
  const edits = new Map<string, string>();
  const deleted = new Set<string>();
  for (const event of events)
    if (event.what === 'comment edited') edits.set(event.comment, event.text);
    else if (event.what === 'comment deleted') deleted.add(event.comment);

  const now = (one: Said) => {
    if (deleted.has(one.id)) {
      const { text: _, files: _files, buttons: _buttons, ...rest } = one;
      return { ...rest, deleted: true };
    }
    const text = edits.get(one.id);
    return text === undefined ? one : { ...one, text, edited: true };
  };
  return events.flatMap((event) => {
    if (event.what === 'comment edited' || event.what === 'comment deleted') return [];
    return [event.what === 'commented' ? now(event) : event];
  });
}
