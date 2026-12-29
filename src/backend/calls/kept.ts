/** Keeps what is known of each open project the same as its files, and lets go of it when nobody uses it any more. */
import type { Finds } from '#backend/cache/from.ts';
import { Due } from './due.ts';
import type { Folders } from './folders.ts';
import { Lookers, type LookersOptions, type Open } from './lookers.ts';
import { type AsksOther, Looks, type Saved, type Saving, type Work } from './looks.ts';
import { Measures } from './measures.ts';
import { Opened, type OpenedOptions } from './opened.ts';
import { besideGit, isBusy, isDamaged, patiently, StillReading } from './patience.ts';
import { Refused } from './refusal.ts';
import { Uses } from './uses.ts';

/** A project that nobody could look at the last time. */
interface Failed {
  readonly error: Error;
  readonly due: number;
}

/** After a look that failed, it rests at least this long. */
const REST = 2000;
/** How much longer it rests after it couldn't look at all. */
const CALMER = 10;

export interface KeptOptions extends LookersOptions, Pick<OpenedOptions, 'say'> {
  readonly asksOther?: AsksOther;
}

export class Kept {
  readonly #folders: Folders;
  readonly #open: Opened;
  readonly #due = new Map<string, Due>();
  readonly #failed = new Map<string, Failed>();
  /** The looks that are going on. */
  readonly #looks = new Map<string, Promise<string>>();
  /** The first look at each project that somebody opens. */
  readonly #opening = new Map<string, Promise<string>>();
  /** How much of each project is read, while that is the first time. */
  readonly #read = new Map<string, number>();
  /** Whether it stays, so that it is worth hearing from the system. */
  readonly #isThorough: boolean;
  readonly #lookers: Lookers;
  readonly #seen: Looks;
  readonly #measures = new Measures();
  readonly #uses = new Uses((id) => {
    this.#letGo(id);
  });

  constructor(folders: Folders, finds: Finds, { isThorough = false, thread, say, asksOther }: KeptOptions) {
    this.#folders = folders;
    this.#isThorough = isThorough;
    this.#lookers = new Lookers(finds, { isThorough, thread });
    this.#seen = new Looks(this.#lookers, asksOther);
    this.#open = new Opened(finds, this.#seen, this.#measures, { say, isShared: thread !== undefined });
  }

  get ids(): string[] {
    return this.#open.ids;
  }

  has = (id: string): boolean => this.#open.has(id);

  of(id: string): Open {
    const project = this.#open.get(id);
    if (!project) throw new Refused(`Project not found: ${id}`);
    return { project, folder: this.#folders.of(id) };
  }

  /** How much of it is read, while that is the first time. */
  read = (id: string): number | undefined => this.#read.get(id);

  /** Nobody closes a project while something here goes on. */
  during = <Of>(id: string, work: () => Promise<Of>): Promise<Of> => this.#uses.during(id, work);

  /** The same for what asks its cache. When that turns out to be damaged, see `sound`. */
  using = <Of>(id: string, work: () => Promise<Of>, isOnce = false): Promise<Of> =>
    this.#uses.during(id, () => this.#open.sound(id, this.#folders.of(id), work, isOnce));

  /** Takes in what changed in the files of a project, once Git is done with them. */
  look = (id: string): Promise<string> => this.#uses.during(id, () => this.#lookOnce(id));

  #lookOnce(id: string): Promise<string> {
    const folder = this.#folders.of(id);
    const look = this.#lookIfFree(id, folder).finally(() => {
      if (this.#looks.get(id) === look) this.#looks.delete(id);
    });
    this.#looks.set(id, look);
    return look;
  }

  #lookPatiently = (id: string, folder: string): Promise<string> =>
    besideGit(folder, () => this.#open.sound(id, folder, () => patiently(() => this.#takeIn(id, folder))));

  /** One that is open already answers with what it knew when another program keeps it busy. */
  async #lookIfFree(id: string, folder: string): Promise<string> {
    try {
      return await this.#lookPatiently(id, folder);
    } catch (error) {
      const known = this.#open.get(id);
      if (!known || !(error instanceof StillReading)) throw error;
      this.#dueOf(id).put();
      return known.version();
    }
  }

  /** The first look at a project is for everybody, since nobody may open it twice. */
  #takeIn(id: string, folder: string): Promise<string> {
    const known = this.#open.get(id);
    if (known) return this.#lookAgain({ project: known, folder });
    const opens = async () => {
      await this.#open.ready(id);
      return this.#lookAt(id, folder);
    };
    const opening = this.#opening.get(id) ?? opens().finally(() => this.#opening.delete(id));
    this.#opening.set(id, opening);
    return opening;
  }

  /** One that can't even be read the first time doesn't stay open. */
  async #lookAt(id: string, folder: string): Promise<string> {
    const due = this.#dueOf(id);
    const at = performance.now();
    let began: ReturnType<Due['begin']> | undefined;
    const known = this.#open.get(id);
    let project = known;
    try {
      this.#lookers.goOn();
      this.#folders.refuseMissing(id);
      this.#refuseOther(id);
      project ??= this.#open.make(id, folder);
      const open = { project, folder };
      if (this.#isThorough) due.hear(() => this.#lookers.hear(open)); // before the look, so that nothing is missed in between
      began = due.begin();
      const last = known?.version();
      const tell = known ? undefined : (share: number) => this.#read.set(id, share);
      const version = await this.#seen.all(open, { ...began.heard, tell });
      this.#lookers.goOn();
      if (project.isClosed) throw new Refused('The project was closed'); // see `lookAgain`
      due.end(began, version !== last);
      if (!known) this.#open.put(id, project);
      this.#failed.delete(id);
      this.#measures.start(project, version);
      return version;
    } catch (error) {
      due.missed(began); // whatever the system said counts again
      if (known?.isClosed === true) throw error; // see `lookAgain`
      if (!known) {
        project?.close();
        await this.#seen.leave(id);
      }
      const rest = Math.max(REST, (performance.now() - at) * CALMER);
      // A damaged cache is made again at once, and nobody may hear of the old one after that
      if (!(error instanceof Error) || isBusy(error) || isDamaged(error)) due.put();
      else {
        this.#failed.set(id, { error, due: performance.now() + rest });
        due.quiet(); // its folder can be gone, and another one come back
      }
      throw error;
    } finally {
      this.#read.delete(id);
    }
  }

  /** Somebody can close it during the look, such as to make its cache again. Then this opens it anew. */
  async #lookAgain({ project, folder }: Open): Promise<string> {
    const { id } = project;
    try {
      return await this.#lookAt(id, folder);
    } catch (error) {
      if (!project.isClosed) throw error;
      return this.#takeIn(id, folder);
    }
  }

  /** One that another Glopper saved is closed as well when it was open, so that nothing is written there any more. */
  #refuseOther(id: string): void {
    const why = this.#folders.whyOther(id);
    if (why === undefined) return;
    this.#letGo(id);
    throw new Refused(why);
  }

  /** Whoever asks for a project that is open never waits for a look, and hears of what that finds the next time. */
  version(id: string): Promise<string> {
    const [project, failed] = [this.#open.get(id), this.#failed.get(id)];
    if (failed && performance.now() < failed.due) return Promise.reject(failed.error);
    if (!project || failed) return this.#looks.get(id) ?? this.look(id);
    const [open, due] = [{ project, folder: this.#folders.of(id) }, this.#dueOf(id)];
    due.hear(() => this.#lookers.hear(open));
    const next = due.next(() => this.#open.isOther(id));
    if (next === 'some') void this.#uses.during(id, () => this.#some(open));
    if (next === 'all' && !this.#looks.has(id)) this.look(id).catch(() => {}); // the next one to ask hears why
    return Promise.resolve(project.version());
  }

  /** Takes in what the system named. When that isn't enough, or nobody can, a look at everything follows. */
  async #some(open: Open): Promise<void> {
    const { project } = open;
    const due = this.#dueOf(project.id);
    try {
      // Nobody ever sees half of what Git or another Glopper changes
      const version = await due.some((names) =>
        besideGit(open.folder, () => patiently(() => this.#lookers.some(open, names))),
      );
      if (version !== undefined) this.#measures.start(project, version);
    } catch {
      // `due` knows that
    }
  }

  /** Takes in what anybody changed until now, for whoever wants to change something. */
  upToDate = (id: string): Promise<void> =>
    this.#uses.during(id, async () => {
      if (!(await this.#named(id))) await this.#lookedAt(id);
    });

  /** Waits for the look at everything that goes on right now, which can be all that was missing, or looks itself. */
  async #lookedAt(id: string): Promise<void> {
    const going = this.#looks.get(id);
    if (going) {
      await going.catch(() => {}); // whoever wanted it hears why
      if (await this.#named(id)) return;
    }
    // One that somebody began since then has seen all of it too
    await (this.#looks.get(id) ?? this.#lookOnce(id));
  }

  /** Whether what the system named was enough. When something is wrong, a look at everything says what. */
  async #named(id: string): Promise<boolean> {
    const project = this.#open.get(id);
    if (!project || !this.#isThorough || this.#failed.has(id)) return false;
    try {
      this.#folders.refuseMissing(id);
      this.#refuseOther(id);
      const [open, due] = [{ project, folder: this.#folders.of(id) }, this.#dueOf(id)];
      due.hear(() => this.#lookers.hear(open));
      const version = await besideGit(open.folder, () => patiently(() => this.#seen.named(open, due)));
      if (version !== undefined) this.#measures.start(project, version);
      return version !== undefined;
    } catch {
      return false;
    }
  }

  /**
   * What is known of the project in a folder, once everything that changed until now is taken in. None when it isn't open here,
   * or nobody can be sure.
   */
  known: AsksOther = async (folder) => {
    const id = this.#folders.at(folder);
    const isHere = id !== undefined && (this.#open.has(id) || this.#looks.has(id));
    return isHere && (await this.#uses.during(id, () => this.#isSure(id))) ? this.#seen.known(id) : undefined;
  };

  /** Waits for a look at everything when only that can tell, as a change does, and then asks once more. */
  async #isSure(id: string): Promise<boolean> {
    if (await this.#named(id)) return true;
    if (this.#open.has(id) && !this.#dueOf(id).isHearing) return false; // no look makes it sure then
    await this.#lookedAt(id).catch(() => {}); // whoever asks looks itself then, and hears why
    return this.#named(id);
  }

  save<Of>(open: Open, work: Work<Of>, fingerprints?: Saving['fingerprints']): Promise<Saved<Of>> {
    const { id } = open.project;
    const locked = async () =>
      (await this.#seen.named(open, this.#dueOf(id))) ?? (await this.#seen.all(open, { isLocked: true }));
    return this.#seen.save(open, work, {
      fingerprints,
      again: (isLocked) => (isLocked ? locked() : this.upToDate(id)),
    });
  }

  /** Takes in what was saved, so that whoever asks next sees it. */
  async follow(id: string, saved: Parameters<Looks['follow']>[1]): Promise<void> {
    const open = this.of(id);
    const version = await patiently(() => this.#seen.follow(open, saved));
    if (version === undefined) await this.#lookPatiently(id, open.folder);
    else this.#measures.start(open.project, version);
  }

  #dueOf(id: string): Due {
    const due = this.#due.get(id) ?? new Due();
    this.#due.set(id, due);
    return due;
  }

  /** Closes a project that nobody uses. */
  #letGo(id: string): void {
    this.#due.get(id)?.quiet();
    this.#due.delete(id);
    void this.#open.leave(id);
  }

  close(): void {
    this.#uses.close();
    this.#lookers.close();
    this.#measures.close();
    for (const due of this.#due.values()) due.quiet();
    this.#open.close();
  }
}
