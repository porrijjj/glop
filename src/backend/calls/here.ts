/** The projects on this computer, each open from the first question on. */
import type { Project } from '#backend/cache/project.ts';
import { keepsFor } from '#backend/storage/keeps-for.ts';
import { type Folder, Folders } from './folders.ts';
import { Kept, type KeptOptions } from './kept.ts';
import type { Finds, Question, Work } from './looks.ts';
import { Notifications } from './notifications.ts';
import { NOWHERE, type Outside } from './outside.ts';
import { onceRead, oneAtATime, patiently, StillReading } from './patience.ts';
import { refusalIn, Unseen } from './refusal.ts';
import { Unsaved } from './unsaved.ts';

type State = 'ready' | 'reading' | 'missing' | 'closed';

const SAVED = 'Your change was saved (do not repeat it), but the updated view could not be loaded right now';

interface HereOptions extends KeptOptions {
  readonly outside?: Outside;
}

export class Here {
  readonly #folders: Folders;
  readonly #finds: Finds;
  readonly #kept: Kept;
  readonly #inLine = oneAtATime();
  /** The folder of whoever uses this computer. */
  readonly home: string;
  /** What that person set and wrote, whatever the project. */
  readonly keeps: ReturnType<typeof keepsFor>;
  /** What the page can get from GitHub. */
  readonly outside: Outside;
  /** What it does for the page that takes long. */
  readonly notifications = new Notifications();
  readonly unsaved = new Unsaved();

  constructor(folders: readonly Folder[], finds: Finds, home: string, options: HereOptions = {}) {
    const { outside = NOWHERE, ...how } = options;
    this.outside = outside;
    this.home = home;
    this.keeps = keepsFor(home);
    this.#folders = new Folders(folders);
    this.#finds = finds;
    this.#kept = new Kept(this.#folders, finds, { ...how, home });
  }

  /** Takes in the project in a folder, which somebody opens while others are open already. Gives its ID. */
  remember(folder: string): Promise<string> {
    return this.#folders.remember(this.home, folder);
  }

  /** Takes a project off the list and closes it, so that somebody can delete its folder. Nothing in it changes. */
  async forget(id: string): Promise<void> {
    await this.#folders.forget(this.home, id);
    this.#kept.leave(id);
  }

  /** Why some projects of this computer can be missing here. */
  whyLost(): string | undefined {
    return this.#folders.whyLost(this.home);
  }

  /** Lets the page open this folder. It can't name one itself, or it could reach any folder of this computer. */
  choose(folder: Folder): void {
    this.#folders.choose(folder);
  }

  /** The folder with this ID, when somebody chose it. */
  chosen(id: string): string | undefined {
    return this.#folders.chosen(id);
  }

  get ids(): string[] {
    return this.#folders.ids;
  }

  /** Where a project is on this computer. */
  folder(id: string): string {
    return this.#folders.of(id);
  }

  /** All that adds to Glopper on this computer right now. */
  get installed(): ReturnType<Finds> {
    return this.#finds();
  }

  /** Those that somebody has asked about, with something to show of each. */
  get open(): string[] {
    return this.#kept.ids;
  }

  async all(): Promise<(Folder & { readonly name: string; readonly state: State })[]> {
    return (await this.#folders.all()).map(({ id, folder, name, found }) => {
      const state = this.#kept.ids.includes(id) ? 'ready' : 'reading';
      return { id, folder, name, state: found === 'there' ? state : found };
    });
  }

  /** Takes in what changed in the files of a project, once Git is done with them. Only the first look at it is for everybody. */
  look = (id: string): Promise<string> => this.#kept.look(id);

  /** What is known of the project in a folder, for a command. It never opens one, so nothing comes in this way. */
  known: Kept['known'] = (folder) => this.#kept.known(folder);

  /** How much of it is read, while that is the first time. */
  read = (id: string): number | undefined => this.#kept.read(id);

  /** The version there is now. What Glopper changes shows at once, and what others change after a while. */
  version = (id: string): Promise<string> => this.#kept.using(id, () => this.#kept.version(id));

  /** Answers from what was taken in last. The first question of a program looks at the files, so a command always does. */
  ask = <Of>(id: string, question: Question<Of>): Promise<Of> =>
    this.#kept.using(id, async () => {
      if (!this.#kept.has(id)) await this.look(id);
      return this.#kept.of(id).project.ask(question);
    });

  /**
   * The same for what only shows the answer. While somebody looks at the files for the first time, that is what was known last.
   * So nothing may be decided by it, and what it refuses is asked again after the look.
   */
  show = <Of>(id: string, question: Question<Of>): Promise<Of> =>
    this.#kept.using(id, async () => {
      const project = await this.#kept.shown(id);
      try {
        return project.ask(question);
      } catch (error) {
        if (!this.isEarly(id) || refusalIn(error) === undefined) throw error;
      }
      return this.ask(id, question);
    });

  /** Whether it only shows what was known last, and whoever changes something has to wait. */
  isEarly = (id: string): boolean => this.#kept.early.of(id) !== undefined;

  /** Resolves with the next project that `isEarly`, or no longer is. */
  get nextEarly(): Promise<void> {
    return this.#kept.early.changed;
  }

  /** Has the files of records that somebody has on the screen looked at before all others. */
  first(id: string, records: readonly string[]): void {
    this.#kept.first(id, records);
  }

  /** Keeps what websites say, by the links that lead there. */
  learn = (id: string, all: Parameters<Project['learn']>[0]): Promise<void> =>
    this.#kept.using(id, async () => {
      if (!this.#kept.has(id)) await this.look(id);
      await patiently(() => this.#kept.of(id).project.learn(all));
    });

  /**
   * Changes a project while nobody else can, and answers once that is taken in. `work` finds everything as it is then. Whoever
   * has to ask for something first gives it as a promise, since a change has its place in line from this call on. `beside` reads
   * what has to be the newest and isn't in the project, right before `work`.
   */
  change = <Of>(
    id: string,
    work: Work<Question<Of>> | Promise<Work<Question<Of>>>,
    beside?: () => Promise<unknown>,
  ): Promise<Of> => this.#kept.during(id, () => this.#change(id, work, beside));

  async #change<Of>(
    id: string,
    work: Work<Question<Of>> | Promise<Work<Question<Of>>>,
    beside?: () => Promise<unknown>,
  ): Promise<Of> {
    const isReady = Promise.all([this.#kept.upToDate(id), work]);
    isReady.catch(() => {}); // it can fail before anybody waits for it, or when nobody ever does, and that would end Glopper
    // It gets in line before anything else, so that the last one to come is saved last. Only one that has to read or
    // copy much first gets in line again after that, because nobody else waits for it meanwhile
    const saving = () =>
      onceRead((fingerprints) =>
        this.#inLine(id, isReady, async () => this.#kept.save(this.#kept.of(id), await work, { fingerprints, beside })),
      );
    const saved = await this.#kept.using(id, saving, true);
    // From here on it is saved, so nothing may do that again
    try {
      await this.#kept.follow(id, saved);
      return await patiently(() => this.#kept.of(id).project.ask(saved.answer));
    } catch (error) {
      if (error instanceof StillReading) throw new Unseen(`${SAVED} because another program is using this project`);
      const why = refusalIn(error);
      if (why !== undefined) throw new Unseen(`${SAVED}: ${why}`);
      throw new Unseen(`${SAVED}: ${String(error)}`, undefined, { cause: error });
    }
  }

  close(): void {
    this.#kept.close();
  }
}
