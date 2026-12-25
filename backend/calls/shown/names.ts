/** The records an answer mentions, so whoever shows it can name them without asking again. */
import type { Now } from '#backend/cache/project.ts';
import { factsOf, itemOf, recordAt } from '#backend/cache/stored.ts';
import type { Given } from '#calls/call.ts';
import type { names } from '#calls/shapes/records.ts';

type Names = Given<typeof names>;

export class Mentioned {
  readonly #now: Now;
  readonly #ids = new Set<string>();

  constructor(now: Now) {
    this.#now = now;
  }

  /** Gives it back, so it can be told and mentioned at once. */
  add = (id: string): string => {
    this.#ids.add(id);
    return id;
  };

  /** Those the project has. Any other ID is all that is known, or already a name. */
  all(): Names {
    const { db } = this.#now;
    const found = Array.from(this.#ids, (id): [string, Names[string]][] => {
      const item = itemOf(db, id);
      if (item === undefined) return [];
      const { type, name, row } = recordAt(db, item);
      const [status] = factsOf(db, item).get('status') ?? [];
      return [
        [
          id,
          {
            ...(type !== undefined && { type }),
            name,
            ...(row.face && { face: row.face }),
            ...(status !== undefined && { status: String(status) }),
          },
        ],
      ];
    });
    return Object.fromEntries(found.flat());
  }
}
