/** What somebody writes on this page, wherever a box for it is. */
import { useSyncExternalStore } from 'react';
import type { Added } from '#calls/comments.ts';
import type { Spot } from '#calls/shapes/activity.ts';
import { useConnection } from './connection.ts';
import { useProject } from './project.ts';

export type { Added } from '#calls/comments.ts';

/** All that you write in this project. */
export function useUnsent() {
  const { id, you } = useProject();
  return useConnection().unsentBy(you.id, id);
}

/** What is written at this place, and how to change it. Without words the box is closed. */
export function useDraft(place: string) {
  const unsent = useUnsent();
  const draft = useSyncExternalStore(unsent.listen, () => unsent.get(place));
  const failed = useSyncExternalStore(unsent.listen, () => unsent.adding.failed(place) ?? unsent.failed(place));
  return {
    ...draft,
    failed,
    /** Without words the box closes. */
    write: (text?: string) => (text === undefined ? unsent.close(place) : unsent.change(place, { text })),
    hold: (spot?: Spot) => unsent.change(place, { spot }),
  };
}

/** The files that are added to what is written there, and how to add others or take one out. */
export function useAdded(place: string) {
  const unsent = useUnsent();
  const { adding } = unsent;
  const files = useSyncExternalStore(unsent.listen, () => unsent.get(place)?.files) ?? NONE;
  return {
    files,
    coming: useSyncExternalStore(unsent.listen, () => adding.coming(place)),
    add: (more: readonly File[]) => adding.add(place, more),
    takeOut: (id: string) => {
      const [out, coming] = [files, adding.coming(place)].map((all) => all.find((one) => one.id === id));
      if (coming) adding.leave(place, coming.id);
      else if (out) unsent.change(place, { files: files.filter((one) => one !== out) });
    },
  };
}
const NONE: readonly Added[] = [];

/** Those of these places at which something is written. */
export function useWritten(places: readonly string[]) {
  const unsent = useUnsent();
  // As one text, so it is the same until something changes
  return new Set(useSyncExternalStore(unsent.listen, () => places.filter(unsent.isWritten).join('\n')).split('\n'));
}
