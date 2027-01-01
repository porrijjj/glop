/** What somebody waits for: everything that somebody else writes to them, and answers to their questions. */
import type { Now } from '#backend/cache/now.ts';
import { eventAt, lastOrder, written } from '#backend/cache/stored.ts';
import type { InShort } from '#backend/files/in-short.ts';
import { triedYou } from '#backend/files/you.ts';
import { meIn } from './agent.ts';
import { type Came, cameIn } from './came-in.ts';
import { NO_USER } from './changes/signed.ts';
import type { Here } from './here.ts';
import { Refused } from './refusal.ts';
import { isTo } from './written-to.ts';

const idsOf = (all: ReturnType<typeof written>): ReadonlySet<string> => new Set(all.map(({ id }) => id));

/** Before anything that can happen, for a project where nothing has yet. */
const FIRST = new Date(0).toISOString();

export class Waiting {
  readonly #began = new Date().toISOString();
  #after: string | undefined;
  /**
   * All that anybody had written by the last look. Git can bring something later that is older, and work with old comments can
   * get another assignee, so neither the time nor who it is for says what is new.
   */
  #known: ReadonlySet<string> | undefined;
  #me: string | undefined;

  /** `after` is when somebody stopped waiting. Without it, only what comes from now on counts. */
  constructor(after?: string) {
    this.#after = after;
  }

  /** From when on somebody has to wait again so that they miss nothing. */
  get after(): string {
    return this.#after ?? this.#began; // when it had to end before its first look
  }

  /** What came in for whoever works as `by` since the last time. A question with all its answers counts until it is closed. */
  async look(here: Here, project: string, by: string | undefined): Promise<Came[]> {
    if (by === undefined) throw new Refused(NO_USER);
    const user = await triedYou(here.keeps);
    return here.ask(project, (now) => {
      const me = meIn(now, user, by);
      if (me.id === undefined) throw new Refused(me.why);
      this.#me = me.id;
      return this.#cameIn(now, me.id);
    });
  }

  /** Whether something that happened can be what they wait for, by what its file says. Only a look can tell for sure. */
  isOf = ({ what, by, hasNote }: InShort): boolean =>
    (['commented', 'answered'].includes(what) || hasNote) && (by === undefined || by !== this.#me);

  #cameIn(now: Now, me: string): Came[] {
    const all = written(now.db);
    const after = this.#after ?? lastOrder(now.db) ?? FIRST;
    const known = this.#known ?? idsOf(all.filter(({ order }) => order <= after));
    this.#known = idsOf(all);
    const fresh = all
      .filter(({ id }) => !known.has(id))
      .map(({ item }) => ({ item, event: eventAt(now.db, item) }))
      .filter(({ event }) => isTo(now, event, me));
    this.#after = fresh.reduce((latest, { event: { order } }) => (order > latest ? order : latest), after);
    return cameIn(now, me, fresh);
  }
}
