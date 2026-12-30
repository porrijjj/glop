/**
 * Starts what an extension or a project brings, and what its tools need once before. Nothing of it runs unless somebody installs
 * the extension or runs one of these tools.
 */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { alone } from '#backend/files/lock.ts';
import { OWN_FILE, type Starting } from '#backend/files/run.ts';
import { NotSaved } from '#backend/files/write.ts';
import { list } from './installed.ts';
import { programFor, programIn } from './programs.ts';
import { hashOf } from '#backend/rules/hash.ts';
import type { World } from './source.ts';

interface Running {
  /** Where it runs. */
  readonly folder: string;
  readonly isAside: boolean;
  readonly world: World;
  /** What somebody typed. It is about the folder they are in, so nothing in it means a file of the tool. */
  readonly typed?: readonly string[];
}

/** Starts a program of its own, or one that it names. `starts` gives how it ended. */
export async function startWith<Of>(
  home: string,
  from: Starting,
  [first = '', ...rest]: readonly string[],
  world: World,
  starts: (program: string, args: readonly string[]) => Promise<Of>,
): Promise<Of> {
  const whole = (word: string) => (OWN_FILE.test(word) ? join(from.folder, word) : word);
  const program = OWN_FILE.test(first) ? whole(first) : await programFor(home, from, first, world);
  try {
    return await starts(program, rest.map(whole));
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    throw new NotSaved(`Could not start ${program}: ${why}`, { cause: error });
  }
}

/** Gives how it ended, where 0 means that it worked. */
export const start = (
  home: string,
  from: Starting,
  words: readonly string[],
  { folder, isAside, world, typed = [] }: Running,
): Promise<number> =>
  startWith(home, from, words, world, (program, args) => world.run(program, [...args, ...typed], { folder, isAside }));

/** Remembers on this computer what tools were prepared with. */
export interface Kept {
  /** Only one Glopper at a time prepares what has this name in this folder. */
  readonly lock: readonly [folder: string, name: string];
  /** None while they were not. */
  readonly read: () => string | undefined;
  readonly keep: (mark?: string) => Promise<unknown>;
}

/** One that isn't installed yet gets its mark when it is. */
export const keptAtHome = (home: string, { id, folder }: Pick<InstalledExtension, 'id' | 'folder'>): Kept => ({
  lock: [home, `prepare-${id}`],
  read: () => list.read(home).find((one) => one.folder === folder)?.prepared,
  keep: (mark) =>
    list.change(home, (all) =>
      all.map((one) => {
        if (one.folder !== folder) return one;
        const { prepared: _, ...others } = one;
        return mark === undefined ? others : { ...others, prepared: mark };
      }),
    ),
});

/** Changes when something has to be prepared again. None when nothing ever has to. */
function markOf(from: Starting): string | undefined {
  const { folder, name, prepare } = from;
  if (prepare.length === 0) return undefined;
  const steps = prepare.map(({ run, lock }) => {
    const file = join(folder, lock);
    if (statSync(file, { throwIfNoEntry: false })?.isFile() !== true)
      throw new NotSaved(`Cannot prepare ${name}: missing ${lock}`);
    const [first = ''] = run;
    const program = OWN_FILE.test(first) ? first : programIn(from, first).sha256;
    return [run, program, hashOf(readFileSync(file))];
  });
  return hashOf(Buffer.from(JSON.stringify(steps)));
}

async function runSteps(home: string, from: Starting, world: World): Promise<void> {
  const { folder, name } = from;
  world.tell(`Preparing ${name}`);
  for (const { run } of from.prepare) {
    world.tell(`Running ${run.join(' ')} in ${folder}`);
    const code = await start(home, from, run, { folder, isAside: true, world });
    if (code !== 0) throw new NotSaved(`Cannot prepare ${name}: ${run.join(' ')} ended with code ${code}`);
  }
}

/**
 * Runs what its tools need once, and gives a mark for it. What was prepared with the same mark stays as it is, unless it has
 * to be done `anew`.
 */
export function prepared(
  home: string,
  from: Starting & { readonly kept: Kept },
  world: World,
  anew = false,
): Promise<string | undefined> {
  const { name, kept } = from;
  const isDone = () => !anew && markOf(from) === kept.read();
  if (isDone()) return Promise.resolve(kept.read());
  return alone(...kept.lock, {
    waits: () => {
      world.tell(`Another Glopper process is preparing ${name}; waiting for it to finish`);
    },
    work: async () => {
      const mark = markOf(from);
      if (isDone()) return mark;
      await kept.keep(); // since half of it could be done
      if (mark === undefined) return mark;
      await runSteps(home, from, world);
      await kept.keep(mark);
      return mark;
    },
  });
}
