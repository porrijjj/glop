import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';

/** The only record somebody asks about, or each that lists the file. */
export const recordsFor = ({ db, items }: Now, all: readonly string[], name: string | undefined): StoredRecord[] =>
  name === undefined ? all.flatMap((id) => items.named(id) ?? []) : [items.record(recordNamed(db, name))];
