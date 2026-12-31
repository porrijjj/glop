/**
 * What the page remembers by itself, all of it listed here. Each has a place, such as a tab, and belongs to one project.
 * A window of Glopper and a browser each remember their own.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { find } from '#calls/find.ts';
import { commentId, draftId } from '#calls/shapes/ids.ts';
import { oneLine } from './one-line.ts';
import { useProject } from './project.ts';

const { filters, not, folds, group, sort, under } = find.takes.shape;
const key = under.unwrap();

/** What records have to have, and what they must not. */
const picks = z.strictObject({ filters: filters.unwrap(), not: not.unwrap() });

/**
 * The row at the top of the screen, and how much of it is above the edge. A heading has no line. What stands around may not
 * have been here yet, so some lines that were say where it is after a change.
 */
const left = z.object({
  under: key,
  line: z.object({ at: z.number(), follow: z.object({ at: z.number(), lines: z.array(key) }).nullable() }).optional(),
  above: z.number(),
});

/** What Glopper did, or what went wrong. `id` is the same for the same thing. */
const past = z.object({
  id: z.string(),
  title: z.string(),
  says: z.string().optional(),
  about: oneLine.optional(),
  isProblem: z.boolean(),
  at: z.string(),
});

/** One thing to remember. What no longer has its form is as if it was never there. */
interface Memory<T> {
  recall: (project: string, place: string) => T | undefined;
  remember: (project: string, place: string, value: T) => void;
  forget: (project: string, place: string) => void;
  /** Forgets it for this place and everything inside it. */
  leave: (project: string, place: string) => void;
}

const changes = new EventTarget();
const listen = (changed: () => void) => {
  changes.addEventListener('change', changed);
  return () => changes.removeEventListener('change', changed);
};

function keep<T>(box: () => Storage, kind: string, shape: z.ZodType<T>): Memory<T> {
  const held = new Map<string, T | undefined>(); // so it is the same one each time, and there also when nothing can be saved
  const named = (project: string, place: string) => `glopper:${project}:${kind}:${place}`;
  addEventListener('storage', ({ key: name }) => {
    if (name === null) held.clear();
    else if (!held.delete(name)) return;
    changes.dispatchEvent(new Event('change')); // another window has changed it
  });
  const change = (name: string, value: T | undefined, save: (saved: Storage, name: string) => void) => {
    held.set(name, value);
    try {
      save(box(), name);
    } catch {
      // The browser saves nothing, so it lasts as long as the page is open
    }
    changes.dispatchEvent(new Event('change'));
  };
  return {
    recall: (project, place) => {
      const name = named(project, place);
      if (!held.has(name)) held.set(name, read(box, name, shape));
      return held.get(name);
    },
    remember: (project, place, value) =>
      change(named(project, place), value, (saved, name) => saved.setItem(name, JSON.stringify(value))),
    forget: (project, place) => change(named(project, place), undefined, remove),
    leave: (project, place) => {
      const all = named(project, place);
      const known = new Set([...held.keys(), ...namesIn(box)]);
      for (const name of known) if (name === all || name.startsWith(`${all}/`)) change(name, undefined, remove);
    },
  };
}

const remove = (saved: Storage, name: string) => saved.removeItem(name);

function namesIn(box: () => Storage) {
  try {
    return Object.keys(box());
  } catch {
    return []; // nothing was ever saved
  }
}

function read<T>(box: () => Storage, name: string, shape: z.ZodType<T>) {
  let saved: unknown;
  try {
    saved = JSON.parse(box().getItem(name) ?? 'null');
  } catch {
    // Nothing can be read, so nothing was there
  }
  return shape.safeParse(saved).data;
}

/** Until this window is closed, also when the page is loaded again. */
const visit = <T>(kind: string, shape: z.ZodType<T>) => keep(() => sessionStorage, kind, shape);
/** For good, in all windows of this browser. */
const good = <T>(kind: string, shape: z.ZodType<T>) => keep(() => localStorage, kind, shape);

export const memory = {
  /** Whether the page has said that the last update failed. It belongs to no project. */
  failedUpdate: visit('failed-update', z.literal(true)),
  /** The address the project was left at. */
  home: visit('home', z.string()),
  /** Of a list. */
  search: visit('search', z.string()),
  /** Those chosen instead of the ones the tab starts with. */
  filters: visit('filters', picks),
  folds: visit('folds', folds.unwrap()),
  /** How far something is scrolled. */
  scroll: visit('scroll', z.object({ left: z.number(), top: z.number() })),
  /** Where a list was left, or each column of a board by its name. */
  row: visit('row', z.record(z.string(), left.optional())),
  /** How high each row of a list was that somebody has seen, by its name, so it is as long as before when they come back. */
  heights: visit('heights', z.record(z.string(), z.number())),
  /** What a list was scrolled to last, so it goes to each only once: the open record, or the line of an activity. */
  shown: visit('shown', z.string()),
  /** The filters, search and order a list had last, so only other ones start at the top. */
  sorted: visit('sorted', z.string()),
  /** Which side bar of a file is open. */
  side: visit('side', z.string()),
  /** How much room it has there, beside the file or below it. */
  sideRoom: visit('side-room', z.object({ width: z.number().optional(), height: z.number().optional() })),
  /** What someone looks at in a file. Each type of file has its own, and only that knows its form. */
  camera: visit('camera', z.unknown()),
  /** The record whose file one is compared with. */
  against: visit('against', z.string()),
  /** How the two are compared, and how far across the change from one to the other is. */
  comparison: visit('comparison', z.object({ way: z.string().optional(), cut: z.number().min(0).max(100).optional() })),
  /** The chosen comment on a file. */
  chosen: visit('chosen', z.string()),
  /** Under which event of a list somebody writes each reply, by the place of its draft. */
  replying: visit('replying', z.record(z.string(), z.object({ event: z.string(), draft: draftId }))),

  /** Of a tab, or of a section wherever it is. */
  view: good('view', z.string()),
  group: good('group', group.unwrap()),
  order: good('order', z.object({ by: sort.unwrap(), down: z.boolean() })),
  /** The question that a reply answers with Other, at the place of its draft. */
  other: good('other', z.object({ question: commentId, draft: draftId })),
  /** What Notifications lists under Earlier, the newest first. What is about no project belongs to none. */
  earlier: good('earlier', z.array(past)),
  listWidth: good('list-width', z.number()),
  /** How files of a type are drawn, one choice for all of them. Only that type knows the form of its own. */
  display: good('display', z.record(z.string(), z.unknown())),
  /** Whether files of a type repeat. */
  repeat: good('repeat', z.record(z.string(), z.boolean())),
};

/** What was open there starts anew when it is opened again. */
export function startAnew(project: string, place: string) {
  for (const { leave } of [memory.scroll, memory.row, memory.heights, memory.shown]) leave(project, place);
}

export type Held<Kind> = Kind extends Memory<infer T> ? T : never;

/** What is remembered at this place, and how to change it. Changed to nothing, it is forgotten. */
export const useMemory = <T>(one: Memory<T>, place = '') => useMemoryIn(useProject().id, one, place);

/** The same for a project that may not be read yet. */
export function useMemoryIn<T>(id: string, one: Memory<T>, place = '') {
  const value = useSyncExternalStore(listen, () => one.recall(id, place));
  const change = useCallback(
    (to?: T) => (to === undefined ? one.forget(id, place) : one.remember(id, place, to)),
    [one, id, place],
  );
  return [value, change] as const;
}

/**
 * For what is only remembered when it is left, such as how far something is scrolled. The first is done now, and the
 * second when this part of the page is hidden or closed, or the whole page is. An effect gives this back.
 */
export function untilLeft(come: () => void, leave: () => void) {
  come();
  addEventListener('pagehide', leave);
  return () => {
    removeEventListener('pagehide', leave);
    leave();
  };
}
