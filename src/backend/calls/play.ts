/** Which HTML files run right now, and which files each of them can have. */
import { listing } from '#backend/cache/stored.ts';
import { folderOf } from '#backend/files/places.ts';
import { outsideFile, placeIn } from '#backend/rules/files.ts';
import type { Given, Taken } from '#calls/call.ts';
import type { play as definition } from '#calls/file.ts';
import type { Here } from './here.ts';
import { Refused } from './refusal.ts';
import { inProject, type Wanted } from './served.ts';

/** One that runs, with the address it has of its own. */
export interface Run {
  readonly at: string;
  readonly end: () => void;
}

/** How one runs. Whoever serves the page brings it. */
interface Way {
  /** The same each time for one file, and nobody can guess it. */
  readonly idOf: (found: Wanted) => string;
  /** Opens an address for one. */
  readonly open: (found: Wanted, id: string) => Promise<Run>;
}

/** Each is there once, however many listen, such as before and after a lost connection. */
class Runs {
  readonly #all = new Map<string, { readonly run: Promise<Run>; listeners: number }>();
  way: Way | undefined;

  /** The address of one that runs. */
  at = async (id: string): Promise<string | undefined> => (await this.#all.get(id)?.run)?.at;

  /** Resolves once it runs. Gives its ID and how to leave it, and the last one to leave ends it. */
  async join(found: Wanted): Promise<{ id: string; leave: () => void }> {
    if (!this.way) throw new Refused('Only the dashboard can run a file');
    const id = this.way.idOf(found);
    const one = this.#all.get(id) ?? { run: this.way.open(found, id), listeners: 0 };
    this.#all.set(id, one);
    one.listeners += 1;
    const leave = (end?: () => void) => {
      one.listeners -= 1;
      if (one.listeners > 0) return;
      this.#all.delete(id);
      end?.();
    };
    try {
      const { end } = await one.run;
      return { id, leave: () => leave(end) };
    } catch (error) {
      leave();
      throw error;
    }
  }
}

const runs = new WeakMap<Here, Runs>();
/** What runs in this Glopper. */
export function runsOf(here: Here): Runs {
  const its = runs.get(here) ?? new Runs();
  runs.set(here, its);
  return its;
}

const beside = (place: string, name: string) => {
  const folder = folderOf(place) ?? '';
  return placeIn(folder, outsideFile(folder)?.path === '' ? folder + name : name);
};

/** Where a file is that `opened` asks for. It can only have those in its own folder that the same record lists. */
export async function inRun(here: Here, opened: Wanted, name: string): Promise<Wanted | undefined> {
  const place = beside(opened.place, name);
  const isWithIt = await here.show(opened.project, ({ db }) => {
    const records = new Set(listing(db, opened.place));
    return listing(db, place).some((record) => records.has(record));
  });
  return isWithIt ? { project: opened.project, place } : undefined;
}

/** It runs until whoever listens is gone, also when their window was only closed. */
export async function* play(
  here: Here,
  { project, path }: Taken<typeof definition>,
  left?: AbortSignal,
): AsyncGenerator<Given<(typeof definition)['gives']>> {
  const { promise: isOver, resolve } = Promise.withResolvers<void>();
  left?.addEventListener('abort', () => resolve(), { once: true });
  const found = await inProject(here, [project, ...path.split('/')]);
  if (!found) throw new Refused(`File not found: ${path}`);
  const { id, leave } = await runsOf(here).join(found);
  try {
    if (left?.aborted === true) return;
    yield { shown: `/run/${id}` };
    await isOver;
  } finally {
    leave();
  }
}
