import type { Column } from './column.ts';
import type { Database } from './database.ts';
import { ordered, ranked } from './order.ts';
import type { Choice } from './properties.ts';

/** A choice, with the item it is when it stands for a record. */
export type Option = Choice & { readonly item?: number };

/** Whatever the items of a collection say, each once and in order. A value can be a record too. */
export function saidIn(db: Database, column: Column): readonly Option[] {
  const used = column.used();
  const rows = db.all<[string, string, number]>(
    'select id, name, n from items where id in (select value from json_each(?))',
    JSON.stringify(used.map(([, value]) => value)),
  );
  const records = new Map(rows.map(([record, name, item]) => [record, { id: record, name, item }]));
  const named = used.map(([, value]): Option => {
    const said = String(value);
    return records.get(said) ?? { id: said, name: said };
  });
  const isRecords = named.some(({ item }) => item !== undefined);
  const places = isRecords ? ranked(named.map(({ name }) => name)) : used.map(([number]) => column.ranks[number] ?? 0);
  return ordered(Array.from(named.keys()), (i) => places[i], false).flatMap((i) => named[i] ?? []);
}
