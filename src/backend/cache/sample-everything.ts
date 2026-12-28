import type { Database } from './database.ts';

/** All that a cache has, without the numbers it gives by itself. */
export const everything = (own: Database) => ({
  items: own.all('select id, kind, type, record, name, called, sort, said, row, own, worked from items order by id'),
  facts: own.all('select id, property, place, value from facts join items using (n) order by id, property, place'),
  notices: own.all("select value from notes where name = 'notices'"),
});
