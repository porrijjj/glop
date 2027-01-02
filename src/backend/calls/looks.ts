/** Looks at the files of projects, each beside everything else, and changes a project only right after a look at it. */
import type { Now } from '#backend/cache/now.ts';
import type { Change } from '#backend/files/change.ts';
import type { Fingerprints } from '#backend/files/fingerprints.ts';
import type { Line } from '#backend/files/turn.ts';
import { changeAt } from '#backend/storage/change-at.ts';
import type { Open, Lookers } from './lookers.ts';
import type { Looked, Wants } from './looking.ts';
import type { Due } from './due.ts';
import { goingBy, Outdated } from './latest.ts';
import { lineUp, patiently, shared, stillWritten } from './patience.ts';

export type { Finds } from '#backend/cache/from.ts';

/** How often it looks again because somebody changed something meanwhile. */
const TRIES = 3;
/** How often it tries again because a file that it is about was another one than what is known. */
const OUTDATED = 5;
/** For how long a change waits for those of others. */
const LONGEST = 30_000;

/** What somebody wants to know of a project, from one version of it. */
export type Question<Of> = (now: Now) => Of;

/** What changes a project, given it as it is then. */
export type Work<Of> = (now: Now, all: Change) => Of;

export interface Saving {
  readonly fingerprints?: Fingerprints | undefined;
  /** Reads what `work` goes by besides the project, each time right before it. */
  readonly beside?: (() => Promise<unknown>) | undefined;
  /** Takes in what others changed since the last look, before it tries again. */
  readonly again: (isLocked: boolean) => Promise<unknown>;
  /** Hears the version with files in it that turned out to be others, also when nothing is saved after that. */
  readonly onOthers?: ((version: string) => void) | undefined;
}

/**
 * Asks another Glopper that has the project in this folder open for what it knows, once it has taken in everything until now.
 * That can be a look at everything, also the first one, so nobody else begins one beside it. None when there is none, or it
 * isn't sure.
 */
export type AsksOther = (folder: string) => Promise<Looked | undefined>;

export interface Saved<Of> {
  readonly answer: Of;
  readonly all: Change;
}

export class Looks {
  readonly lookers: Lookers;
  /** What the last look at everything saw of each project. */
  readonly #seen = new Map<string, Looked>();

  readonly #asksOther: AsksOther | undefined;
  readonly #share = shared<string | undefined>();

  constructor(lookers: Lookers, asksOther?: AsksOther) {
    this.lookers = lookers;
    this.#asksOther = asksOther;
  }

  /** What was last known of a project, with how often a Glopper had changed it before. */
  known = (id: string): Looked | undefined => this.#seen.get(id);

  /** Spares a look at everything when another Glopper has kept the same cache up to date. */
  async #fromOther({ project, folder }: Open): Promise<Looked | undefined> {
    const known = await this.#asksOther?.(folder);
    return known && project.isSince(known.version) && !project.isOtherInstalled() ? known : undefined;
  }

  /** Takes in everything that changed, and gives the version there is then. */
  async all(open: Open, wants?: Wants): Promise<string> {
    // Nobody else can answer while the project is locked
    const known = wants?.isLocked === true ? undefined : await this.#fromOther(open);
    const looked = known ?? (await this.lookers.all(open, wants));
    this.#seen.set(open.project.id, looked);
    return looked.version;
  }

  /** Takes in only what the system has named until now. None when only a look at everything can tell. All who ask at once share that. */
  named = (open: Open, due: Due): Promise<string | undefined> =>
    this.#share(open.project, () => this.#named(open, due));

  async #named(open: Open, due: Due): Promise<string | undefined> {
    const changes = await this.lookers.untilNow(open);
    if (changes === undefined) return undefined;
    // Whoever only asks takes nothing then, or that would count as lost, and everybody would have to look at everything again
    if (due.isUnsure) return undefined;
    const version = await due.some(async (_, names) => names && (await this.lookers.some(open, names)));
    if (version !== undefined) this.#seen.set(open.project.id, { version, changes });
    return version;
  }

  /**
   * Changes a project right after a look at it, while everything else goes on. It looks again only when a Glopper has
   * changed something since, and lets others change the project meanwhile. After a few times it no longer does, so that
   * its turn comes. It also tries again when a file that it is about is another one than
   * anybody heard of. Once this gives something, that is saved, so only `follow` may be tried again from then on.
   */
  async save<Of>(open: Open, work: Work<Of>, { again, onOthers, ...how }: Saving): Promise<Saved<Of>> {
    let outdated = 0;
    for (let tries = 1; ;) {
      const isLast = tries === TRIES;
      const saved = await lineUp(
        open.folder,
        (line) => this.#save(open, work, { ...how, line, again, isLast }),
        LONGEST,
      );
      if (saved instanceof Outdated) {
        outdated += 1;
        if (outdated === OUTDATED) throw stillWritten();
        const { names, refusal } = saved;
        if (refusal) await patiently(() => open.project.doubt(names.keys()));
        const version = (await this.lookers.some(open, names)) ?? (await this.all(open));
        onOthers?.(version);
        if (refusal) throw refusal;
        continue;
      }
      if (saved) return saved;
      tries += 1;
      await again(false);
    }
  }

  /** None when somebody else has changed something since the last look. Nothing was saved then, nor when it is outdated. */
  #save<Of>(
    open: Open,
    work: Work<Of>,
    { line, fingerprints, beside, again, isLast }: Saving & { readonly line: Line; readonly isLast: boolean },
  ): Promise<Saved<Of> | Outdated | null> {
    this.lookers.goOn();
    const { project, folder } = open;
    const last = this.#seen.get(project.id);
    const isOld = (changes: number | undefined) => last === undefined || last.changes !== changes;
    const by = goingBy();
    return changeAt(
      folder,
      (all, changes) => {
        if (isOld(changes) && !isLast) return null;
        const answer = project.ask((now) => {
          all.refuseShut(now.shut); // or the work is refused for what only seems to be missing
          const saved = by.noted(now, (latest) => work(latest, all));
          all.refuseShut(now.shut);
          return saved;
        });
        return { answer, all };
      },
      line,
      {
        fingerprints,
        beside,
        outside: this.lookers.outsideOf(open),
        first: (changes) => (isLast && isOld(changes) ? again(true) : undefined),
        last: () => by.refuseOthers(project),
      },
    ).catch((error: unknown) => {
      if (error instanceof Outdated) return error;
      throw error;
    });
  }

  /** Takes in what was saved. Gives the version with that in it, or none when only a look at everything can tell. */
  follow(open: Open, { all }: Saved<unknown>): Promise<string | undefined> {
    this.lookers.goOn();
    return this.lookers.some(open, new Map([...all.writes, ...all.copies].map(({ place }) => [place, true])));
  }

  /** Lets go of a project that is closed. */
  async leave(id: string): Promise<void> {
    this.#seen.delete(id);
    await this.lookers.leave(id);
  }
}
