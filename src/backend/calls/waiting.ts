/** What somebody waits for: everything that somebody else writes to them, and answers to their questions. */
import type { Now } from '#backend/cache/now.ts';
import { written } from '#backend/cache/stored.ts';
import type { InShort } from '#backend/files/in-short.ts';
import { Waits } from '#backend/files/waits.ts';
import { triedYou } from '#backend/files/you.ts';
import { meIn } from './agent.ts';
import { type Came, cameIn } from './came-in.ts';
import { NO_USER } from './changes/signed.ts';
import type { Here } from './here.ts';
import { Refused } from './refusal.ts';

/** For whoever goes on from one that isn't there, such as after somebody deleted `.glopper`. */
const unknown = (after: string) =>
  `Glopper has no wait ${after} in this project on this computer, so it cannot tell what you missed. Look at recent activity on your work, then run glopper wait`;

/** For whoever has none to go on from, also when somebody deleted or damaged what they had. */
const ANEW =
  'Waiting from now on, since no earlier wait is saved for you in this project on this computer. Look at recent activity on your work for anything older';

/** Where somebody goes on from: one that ended, with what it knew. */
interface From {
  readonly project: string;
  readonly id: string;
  readonly user: string;
  readonly known: ReadonlySet<string>;
}

export class Waiting {
  readonly #after: string | undefined;
  readonly #tell: (line: string) => void;
  #from: From | undefined;
  /** All that anybody had written by the last look. */
  #seen: readonly string[] = [];
  /**
   * The same once somebody has all that came in then. Git can bring something later that is older, and work with old comments can
   * get another assignee, so neither the time nor who it is for says what is new.
   */
  #known: readonly string[] | undefined;

  /**
   * `after` is the ID of the one that somebody goes on from. Without it, that is their last one here. `tell` says something at
   * once, before anything has come in.
   */
  constructor(after: string | undefined, tell: (line: string) => void) {
    this.#after = after;
    this.#tell = tell;
  }

  /** What came in for whoever works as `by` since the last time. A question with all its answers counts until it is closed. */
  async look(here: Here, project: string, by: string | undefined): Promise<Came[]> {
    if (by === undefined) throw new Refused(NO_USER);
    const user = await triedYou(here.keeps);
    return here.ask(project, (now) => {
      const me = meIn(now, user, by);
      if (me.id === undefined) throw new Refused(me.why);
      return this.#cameIn(now, project, me.id);
    });
  }

  /** Whether something that happened can be what they wait for, by what its file says. Only a look can tell for sure. */
  isOf = ({ what, by, hasNote }: InShort): boolean =>
    (['commented', 'answered'].includes(what) || hasNote) && (by === undefined || by !== this.#from?.user);

  /** One that begins anew knows what is there, and saves that at once, in case it is stopped by force. */
  #begin(project: string, user: string, all: readonly string[]): From {
    const waits = new Waits(project, this.#tell);
    const last = this.#after ?? waits.last(user);
    if (last === undefined) {
      const { id, save } = waits.ending({ user, known: [...all] });
      this.#tell(ANEW);
      save();
      return { project, id, user, known: new Set(all) };
    }
    const known = waits.known(last);
    if (!known) throw new Refused(unknown(last));
    return { project, id: last, user, known };
  }

  #cameIn(now: Now, project: string, me: string): Came[] {
    const all = written(now.db);
    const ids = all.map(({ id }) => id);
    this.#from ??= this.#begin(project, me, ids);
    const known = this.#known ? new Set(this.#known) : this.#from.known;
    this.#seen = ids;
    const fresh = all.filter(({ id }) => !known.has(id)).map(({ item }) => item);
    return cameIn(now, me, fresh);
  }

  /** Whoever looked has all that came in. Until then it is new again in the next look, since asking for it can fail. */
  took(): void {
    this.#known = this.#seen;
  }

  /** The ID to go on from, and what saves it once all of it is said. None when that is the last one of somebody. */
  end(): { readonly id: string | undefined; readonly save: () => void } {
    if (!this.#from || !this.#known) return { id: this.#after, save: () => {} };
    const { project, id, user, known: before } = this.#from;
    const waits = new Waits(project, this.#tell);
    if (!waits.known(id)) return waits.ending({ user, known: [...this.#known] }); // somebody deleted or damaged it meanwhile
    const known = this.#known.filter((one) => !before.has(one));
    return known.length === 0 ? { id, save: () => {} } : waits.ending({ user, after: id, known });
  }
}
