/** What a thread does that looks at the files of one project, so that nothing else ever waits for them. */
import type { Installed } from '#backend/cache/from.ts';
import { Project } from '#backend/cache/project.ts';
import type { Names } from '#backend/files/names.ts';
import type { Heap } from '#backend/files/heap.ts';
import { settledChanges } from '#backend/files/save.ts';
import { insideThread } from '#backend/files/thread.ts';
import { type Carried, packed } from './carried.ts';
import type { Hearing } from './hearing.ts';
import { type Looked, Looking } from './looking.ts';

export interface Given {
  readonly id: string;
  readonly folder: string;
  readonly isThorough: boolean;
}

/** A look that somebody wants. `n` says to which one an answer belongs. */
export interface Wanted {
  readonly n: number;
  /** All that is installed, as JSON. */
  readonly installed: string;
  /** None for whoever only wants to hear what changed until now. */
  readonly names?: Names;
  /** None for a look at only these names. */
  readonly all?: { readonly isFirst: boolean; readonly isLocked: boolean; readonly isLost: boolean };
}

/** What somebody asks of the thread. */
export type Asked = Wanted | 'hear' | 'close';

export type Said =
  | { readonly n: number; readonly looked: Looked }
  | { readonly n: number; readonly version: string | undefined }
  | { readonly n: number; readonly share: number }
  /** What the system said until now was told before this. See `Looked`. */
  | { readonly n: number; readonly changes: number | undefined }
  | { readonly n: number; readonly failed: Carried }
  /** What the system said, or that it says nothing more. */
  | { readonly heard: Names; readonly isLost: boolean }
  | { readonly isOver: true }
  | { readonly isAlive: true };

/** How often it says that it goes on. */
const ALIVE = 1000;
/** When it couldn't for this long, the computer slept, and nobody knows what happened to the project then. */
const SLEPT = 10_000;
/** So that many files that change at once are told as one. */
const TOGETHER = 20;

type Say = (said: Said) => void;

function tellNow(say: Say, heap: Heap): void {
  const { names, isLost } = heap.take(true);
  say({ heard: names, isLost });
}

/** Tells what the system says, a moment later, so that what came together is told together. */
function telling(say: Say): (heap: Heap) => void {
  let isTelling = false;
  return (heap) => {
    if (isTelling) return;
    isTelling = true;
    setTimeout(() => {
      isTelling = false;
      tellNow(say, heap);
    }, TOGETHER);
  };
}

class LookingThread {
  readonly #folder: string;
  readonly #say: Say;
  readonly #project: Project;
  readonly #looking: Looking;
  readonly #alive: NodeJS.Timeout;
  #installed: { readonly text: string; readonly all: Installed } | undefined;
  #hearing: Hearing | undefined;
  /** When it last said that it goes on. This clock also counts while the computer sleeps. */
  #said = Date.now();

  constructor({ id, folder, isThorough }: Given, say: Say) {
    this.#folder = folder;
    this.#say = say;
    this.#project = new Project(id, folder, this.#finds, { isShared: true });
    this.#looking = new Looking(this.#project, folder, { isThorough, isAlone: true });
    this.#alive = setInterval(() => {
      if (this.#hasSlept()) this.#stopHearing();
      this.#said = Date.now();
      say({ isAlive: true });
    }, ALIVE);
  }

  readonly #finds = (): Installed => {
    if (!this.#installed) throw new Error('Nobody said what is installed');
    return this.#installed.all;
  };

  /** Listens to the system from now on. */
  hear(): void {
    this.#hearing?.close();
    const onOver = () => {
      this.#say({ isOver: true });
    };
    this.#hearing = this.#looking.hear({ onNews: telling(this.#say), onOver });
    this.#hearing.heap.take(true); // whoever asked for it looks at everything after this anyway
  }

  readonly #hasSlept = (): boolean => Date.now() - this.#said > SLEPT;

  /** Somebody has to listen again, and look at everything after that. */
  #stopHearing(): void {
    if (!this.#hearing) return;
    this.#hearing.close();
    this.#hearing = undefined;
    this.#say({ isOver: true });
  }

  /** Tells everything that changed until now. Gives how often a Glopper had changed the project before, or none when only a look at everything can tell. */
  async #untilNow(): Promise<number | undefined> {
    const hearing = this.#hearing;
    if (!hearing || this.#hasSlept() || (await hearing.isElsewhere())) return undefined;
    const changes = settledChanges(this.#folder);
    if (!(await hearing.isUpToDate())) return undefined;
    const unsaid = await this.#looking.unsaid();
    if (!unsaid) return undefined;
    for (const [name, isMoved] of unsaid) hearing.heap.add(name, isMoved);
    tellNow(this.#say, hearing.heap);
    return changes;
  }

  async #answer({ n, names, all }: Wanted): Promise<Said> {
    if (!names) return { n, changes: await this.#untilNow() };
    return all ? { n, looked: await this.#all(n, names, all) } : { n, version: await this.#looking.some(names) };
  }

  async look(wanted: Wanted): Promise<void> {
    const { n, installed: text } = wanted;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it was one before, and nothing here runs its code
    if (this.#installed?.text !== text) this.#installed = { text, all: JSON.parse(text) as Installed };
    try {
      this.#say(await this.#answer(wanted));
    } catch (error) {
      this.#say({ n, failed: packed(error) });
    }
  }

  async #all(n: number, names: Names, { isFirst, ...how }: NonNullable<Wanted['all']>): Promise<Looked> {
    if ((await this.#hearing?.isElsewhere()) === true) this.#stopHearing();
    const tell = (share: number) => {
      this.#say({ n, share });
    };
    return this.#looking.all({ names, ...how, ...(isFirst && { tell }) });
  }

  async close(): Promise<void> {
    clearInterval(this.#alive);
    this.#hearing?.close();
    await this.#looking.close();
    this.#project.close();
  }
}

/** Does its work when this is such a thread, and otherwise nothing. */
export function lookApart(): void {
  const inside = insideThread<Given, Asked, Said>();
  if (!inside) return;
  const thread = new LookingThread(inside.given, inside.say);
  inside.hear((asked) => {
    if (asked === 'hear') thread.hear();
    else if (asked === 'close') void thread.close().finally(inside.leave);
    else void thread.look(asked);
  });
}
