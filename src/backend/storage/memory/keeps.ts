/** Keeps what somebody set or wrote in memory, only for tests. */
import type { Readable } from 'node:stream';
import type { Keeps } from '#backend/files/keeps.ts';
import { MADE } from '#backend/files/places.ts';
import { type Kept, opened } from './kept.ts';
import { late } from './late.ts';
import { realOf } from './real.ts';

/** As long as one stays that is in no draft. */
const DAY = 86_400_000;
const placeOf = (name: string) => `${MADE}/${name}.json`;

/** Those with the same name one after the other, in the order they came. */
async function changed(kept: Kept, name: string, work: () => Promise<string>): Promise<void> {
  const before = kept.last.get(name);
  const mine = Promise.withResolvers<void>();
  kept.last.set(name, mine.promise);
  try {
    await before;
    kept.put(placeOf(name), Buffer.from(await work()));
  } finally {
    mine.resolve();
  }
}

export function keepsIn(kept: Kept): Keeps {
  const text = late((name: string) => kept.files.get(placeOf(name))?.content.toString());
  return {
    text,
    changed: late((name) => kept.files.get(placeOf(name))?.mark.changed ?? 0),
    change: (name, work) =>
      changed(
        kept,
        name,
        late(() => work(text(name))),
      ),
    called: (name) => `${kept.folder}/${placeOf(name)}`,
    keepUnsent: late(async (id: string, { name, content, most }: { name: string; content: Readable; most: number }) => {
      if (kept.unsent.has(id)) return false;
      const all = Buffer.concat(await content.toArray());
      if (all.length <= most) kept.unsent.set(id, { name, content: all, left: Date.now() });
      return all.length <= most;
    }),
    unsent: late((ids: readonly string[]) => {
      const all = ids.map((id) => [id, kept.unsent.get(id)] as const);
      return new Map(
        all.flatMap(([id, one]) =>
          one ? [[id, realOf(kept, `${MADE}/unsent/${id}/${one.name}`, one.content)] as const] : [],
        ),
      );
    }),
    openUnsent: late((id: string) => {
      const one = kept.unsent.get(id);
      return one ? opened(one.content) : null;
    }),
    forgetUnsent: late((used: ReadonlySet<string>, left: ReadonlySet<string>) => {
      for (const [id, one] of kept.unsent)
        if (left.has(id)) one.left = Date.now();
        else if (!used.has(id) && Date.now() - one.left > DAY) kept.unsent.delete(id);
    }),
  };
}
