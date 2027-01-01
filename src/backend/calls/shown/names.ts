/** The records an answer mentions, so whoever shows it can name them without asking again. */
import { recordsIn } from '#backend/files/mentions.ts';
import type { Now } from '#backend/cache/now.ts';
import { ME } from '#backend/cache/properties.ts';
import { standingOf } from '#backend/rules/definitions.ts';
import type { Given } from '#calls/call.ts';
import type { names } from '#calls/shapes/records.ts';
import { short } from './plain.ts';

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

  /** The same with the records that a text leads to. */
  text(text: string): string {
    for (const id of recordsIn(text)) this.add(id);
    return text;
  }

  /** Those the project has, and whoever asks. Any other ID is all that is known, or already a name. */
  all(): Names {
    const { items } = this.#now;
    const found = items.numbers(this.#ids);
    items.fetch(found.values());
    const records = Object.fromEntries(
      Array.from(found, ([id, item]): [string, Names[string]] => {
        const { type, name, row } = items.record(item);
        const [status] = items.facts(item).get(standingOf(type)) ?? [];
        return [
          id,
          {
            ...(type !== undefined && { type }),
            name,
            ...(row.face && { face: row.face }),
            ...(status === undefined
              ? row.about !== undefined && { about: short(row.about) }
              : { status: String(status) }),
          },
        ];
      }),
    );
    return this.#ids.has(ME.id) ? { ...records, [ME.id]: { name: ME.name } } : records;
  }
}
