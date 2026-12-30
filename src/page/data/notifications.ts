/**
 * All that the page says about what Glopper does: what takes a while, and what came of it. Notifications lists it, and a toast
 * is only the loud form of a line there. Whatever has something to say tells it here with one call, and is known nowhere else:
 * `follow` for what gives a promise, `useGoesOn` for what is so for a while, and `say` for what has just happened. What the page
 * has Glopper change is told by itself, since Glopper lists that for `changes.ts`.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { LASTING } from '#calls/notifications.ts';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { whyNot } from './connection.ts';
import { memory, useMemoryIn, type Held } from './memory.ts';

/** What stays of something, on this computer. */
export type Past = Held<typeof memory.earlier>[number];

export interface Job {
  /** The same for the same thing, so that is never there twice. */
  readonly id: string;
  /** What goes on. */
  readonly title: string;
  /** Small facts about it. */
  readonly says?: string | undefined;
  /** How far it is, from 0 to 1, when that is known. */
  readonly share?: number | undefined;
  /** The one it is about. Without it, it is about all of them. */
  readonly project?: ProjectId | undefined;
  /** What to say once it is over, after how many seconds, if there is anything. */
  readonly done: string | ((seconds: number) => string | undefined);
  /** What to say instead when it went wrong. Without it, something else on the page says that. */
  readonly failed?: string | undefined;
  /** Whether something is wrong as long as it goes on. */
  readonly isLoud?: boolean;
}

/** How it ended. */
interface End {
  readonly isFailed: boolean;
  readonly why?: string | undefined;
}

const LAST = 50;

interface Going extends Job {
  readonly isLasting: boolean;
}

/** Whatever goes on, also what doesn't show yet. */
let going: readonly Going[] = [];
/** What Glopper lists itself, all of it lasting. */
let inGlopper: readonly Job[] = [];
/** What has happened and is said loudly until somebody closes it. */
let happened: readonly Past[] = [];
/** What there is to see of both, the newest last. */
let seen: { readonly now: readonly Job[]; readonly loud: readonly (Job | Past)[] } = { now: [], loud: [] };

const changes = new EventTarget();
const listen = (changed: () => void) => {
  changes.addEventListener('change', changed);
  return () => changes.removeEventListener('change', changed);
};
function tell() {
  const own = going.filter(({ id, isLasting }, at) => isLasting && going.findIndex((one) => one.id === id) === at);
  const now = [...own, ...inGlopper];
  seen = { now, loud: [...now.filter(({ isLoud }) => isLoud === true), ...happened] };
  changes.dispatchEvent(new Event('change'));
}

export const useNow = () => useSyncExternalStore(listen, () => seen.now);
/** What a toast says. One that has an `at` has happened. */
export const useLoud = () => useSyncExternalStore(listen, () => seen.loud);

/** The last ones of a project and of all, the newest first. */
export function useEarlier(project: ProjectId | undefined): readonly Past[] {
  const [all = []] = useMemoryIn('', memory.earlier);
  const [own = []] = useMemoryIn(project ?? '', memory.earlier);
  if (project === undefined) return all;
  return [...own, ...all].toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, LAST);
}

interface Words extends Omit<Past, 'at'> {
  readonly project?: ProjectId | undefined;
  readonly isLoud?: boolean;
}

/**
 * Says what has happened. When the same one is there from after `since`, another window has seen it too, and this takes its
 * place.
 */
export function say({ project, isLoud = false, ...words }: Words, since = new Date()): void {
  const line: Past = { ...words, at: new Date().toISOString() };
  const place = words.about?.project ?? project ?? '';
  const before = memory.earlier.recall(place, '') ?? [];
  const others = before.filter(({ id, at }) => id !== line.id || Date.parse(at) < since.getTime());
  memory.earlier.remember(place, '', [line, ...others].slice(0, LAST));
  if (!isLoud) return;
  happened = [...happened.filter(({ id }) => id !== line.id), line];
  tell();
}

/** Says what came of something that Glopper lists. Every page hears of that, also one that is loaded later, so it can be there. */
export function sayOnce(line: Past, project: ProjectId | undefined): void {
  const before = memory.earlier.recall(project ?? '', '') ?? [];
  if (before.some(({ id }) => id === line.id)) return;
  const all = [line, ...before].toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at));
  memory.earlier.remember(project ?? '', '', all.slice(0, LAST));
}

/** All that goes on in Glopper right now. */
export function listed(all: readonly Job[]): void {
  inGlopper = all;
  tell();
}

/** Says it no longer loudly, since somebody knows or it no longer matters. It is still among the earlier ones. */
export function hush(id: string): void {
  if (!happened.some((one) => one.id === id)) return;
  happened = happened.filter((one) => one.id !== id);
  tell();
}

/** Something goes on from now on. `update` says it anew, and `end` that it is over. */
function begin(job: Job) {
  const since = new Date();
  let its: Going = { ...job, isLasting: false };
  going = [...going, its];
  const change = (next?: Going) => {
    const { title, says, share, isLasting } = its;
    going = going.flatMap((one) => (one === its ? (next ?? []) : one));
    its = next ?? its;
    const isSame = its.title === title && its.says === says && its.share === share && its.isLasting === isLasting;
    if (!next || !isSame) tell();
  };
  const timer = setTimeout(() => change({ ...its, isLasting: true }), LASTING);
  return {
    update: (now: Job) => change({ ...now, isLasting: its.isLasting }),
    /** Without `how`, nobody knows what came of it. */
    end: (how?: End) => {
      clearTimeout(timer);
      change();
      if (!how || !(its.isLasting || how.isFailed)) return;
      const { id, project, done, failed } = its;
      const { isFailed, why } = how;
      const said = typeof done === 'string' ? done : done((Date.now() - since.getTime()) / 1000);
      const title = isFailed ? failed : said;
      if (title !== undefined) say({ id, project, title, says: why, isProblem: isFailed }, since);
    },
  };
}

/** Says it until the work is done, and then what came of it. Gives the same as the work. */
export async function follow<T>(job: Job, work: Promise<T>): Promise<T> {
  const { end } = begin(job);
  try {
    const given = await work;
    end({ isFailed: false });
    return given;
  } catch (error) {
    end({ isFailed: true, why: whyOf(error) });
    throw error;
  }
}

/** Why it went wrong, from whatever was thrown. */
export const whyOf = (error: unknown) => (error instanceof Error ? whyNot(error) : undefined);

const WELL: End = { isFailed: false };

/** Says it for as long as there is one, and then `how` it ended. */
export function useGoesOn(job: Job | null, how = WELL): void {
  const last = useRef<ReturnType<typeof begin>>(null);
  useEffect(() => {
    if (!job) {
      last.current?.end(how);
      last.current = null;
    } else if (last.current) last.current.update(job);
    else last.current = begin(job);
  });
  useEffect(
    () => () => {
      last.current?.end();
      last.current = null;
    },
    [],
  );
}
