/** Keeps what is known of each open project the same as its files, and lets go of it when nobody uses it any more. */
import type { Finds } from '#backend/cache/from.ts';
import { Due } from './due.ts';
import type { Folders } from './folders.ts';
import { Lookers, type LookersOptions, type Open } from './lookers.ts';
import { type AsksOther, Looks, type Saved, type Saving, type Work } from './looks.ts';
import { Measures } from './measures.ts';
import { LET_GO, Opened, type Speaking } from './opened.ts';
import { besideGit, isBusy, isDamaged, patiently, StillReading } from './patience.ts';
import { Refused } from './refusal.ts';
import { Uses } from './uses.ts';

export interface KeptOptions extends LookersOptions, Speaking {
  readonly asksOther?: AsksOther;
}

export class Kept {
  readonly #folders: Folders;
  readonly #open: Opened;
  readonly #due = new Map<string, Due>();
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

  constructor(folders: Folders, finds: Finds, { isThorough = false, thread, home, say, asksOther }: KeptOptions) {
    this.#folders = folders;
    this.#isThorough = isThorough;
    this.#lookers = new Lookers(finds, { isThorough, thread, home });
    this.#seen = new Looks(this.#lookers, asksOther);
    this.#open = new Opened(finds, this.#seen, this.#measures, say);
  }

  get ids(): string[] {
    return this.#open.ids;
  }

  /** Those that only show what was known last. */
  get early(): Opened['early'] {
    return this.#open.early;
  }
  has = (id: string): boolean => this.#open.has(id);

  of(id: string): Open {
    const project = this.#open.get(id);
    if (!project) throw new Refused(`Project not found: ${id}`);
    return { project, folder: this.#folders.of(id) };
  }

  /** What there is to show of one. That can be what was known last, so nothing may be decided by it. */
  shown = (id: string): Promise<Open['project']> => this.#open.shown(id, () => this.#looks.get(id) ?? this.look(id));

  /** Looks at the files of records that somebody has on the screen before all others, while only what was known last shows. */
  first(id: string, records: readonly string[]): void {
    const look = async () => {
      const first = this.early.first(id, records);
      if (first) await this.#lookers.some({ ...first, folder: this.#folders.of(id) }, first.names, true);
    };
    this.#uses.during(id, look).catch(() => {}); // the look at everything finds it too, and says what is wrong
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
    if (this.#open.has(id)) return this.#lookAgain(id, folder);
    const opens = async (): Promise<string> => {
      await this.#open.ready(id);
      return this.#lookAgain(id, folder, opens);
    };
    const opening = this.#opening.get(id) ?? opens().finally(() => this.#opening.delete(id));
    this.#opening.set(id, opening);
    return opening;
  }

  /** One that can't even be read the first time doesn't stay open. */
  async #lookAt(id: string, folder: string): Promise<string> {
    const [due, at] = [this.#dueOf(id), performance.now()];
    let began: ReturnType<Due['begin']> | undefined;
    const known = this.#open.get(id);
    let project = known;
    try {
      this.#lookers.goOn();
      this.#folders.refuseMissing(id);
      await this.#refuseOther(id);
      project ??= this.#open.make(id, folder);
      const open = { project, folder };
      // A command never goes by that, and there is nothing in a new cache
      if (!known && this.#isThorough && !project.isNew()) this.#open.early.put(id, project);
      if (this.#isThorough) due.hear(() => this.#lookers.hear(open)); // before the look, so that nothing is missed in between
      began = due.begin();
      const last = known?.version();
      const tell = known ? undefined : (share: number) => this.#read.set(id, share);
      tell?.(0); // it can take a moment until the look begins, and somebody waits already
      const version = await this.#seen.all(open, { ...began.heard, tell });
      this.#lookers.goOn();
      if (project.isClosed) throw LET_GO;
      due.end(began, version !== last);
      if (!known) this.#open.put(id, project);
      this.#measures.start(project, version);
      return version;
    } catch (error) {
      due.missed(began); // whatever the system said counts again
      if (project?.isClosed === true) throw LET_GO; // or it was, before this hears of it
      if (!known) {
        if (project && this.#open.early.of(id) !== project) project.close();
        await this.#open.leave(id);
      }
      // A damaged cache is made again at once, and nobody may hear of the old one after that
      if (!(error instanceof Error) || isBusy(error) || isDamaged(error)) due.put();
      else this.#dueOf(id).fail(error, performance.now() - at); // another one than before when somebody let go of it
      throw error;
    } finally {
      this.#read.delete(id);
    }
  }

  /** Somebody can close it during the look, such as to make its cache again. Then this opens it anew. */
  #lookAgain = (id: string, folder: string, opens = () => this.#takeIn(id, folder)): Promise<string> =>
    this.#lookAt(id, folder).catch((error: unknown) => {
      if (error !== LET_GO) throw error;
      return opens();
    });

  /** One that another Glopper saved is closed as well when it was open, so that nothing is written there any more. */
  async #refuseOther(id: string): Promise<void> {
    const why = await this.#folders.whyOther(id);
    if (why === undefined) return;
    this.#letGo(id);
    throw new Refused(why);
  }

  /** Whoever asks for a project that there is something to show of never waits for a look, and hears of what that finds the next time. */
  version(id: string): Promise<string> {
    const [project, due] = [this.#open.get(id), this.#dueOf(id)];
    if (due.why) return Promise.reject(due.why);
    if (due.hasFailed) return this.#looks.get(id) ?? this.look(id);
    if (!project) return this.shown(id).then((shown) => shown.version());
    const open = { project, folder: this.#folders.of(id) };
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
    if (!project || !this.#isThorough || this.#dueOf(id).hasFailed) return false;
    try {
      this.#folders.refuseMissing(id);
      await this.#refuseOther(id);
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

  save<Of>(open: Open, work: Work<Of>, how: Pick<Saving, 'fingerprints' | 'beside'>): Promise<Saved<Of>> {
    const locked = async () =>
      (await this.#seen.named(open, this.#dueOf(open.project.id))) ?? (await this.#seen.all(open, { isLocked: true }));
    return this.#seen.save(open, work, {
      ...how,
      again: (isLocked) => (isLocked ? locked() : this.upToDate(open.project.id)),
      onOthers: (version) => this.#measures.start(open.project, version),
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

  /** Closes one that nobody goes back to, once all that goes on there is done. */
  leave = (id: string): void => this.#uses.leave(id);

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
