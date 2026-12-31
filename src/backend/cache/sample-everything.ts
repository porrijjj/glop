import { Database } from './database.ts';
import { INSTALLED } from './sample-extension.ts';
import { takeIn } from './sample-take.ts';

/** All that a cache has, without the numbers it gives by itself. */
export const everything = (own: Database) => ({
  items: own.all('select id, kind, type, record, name, called, sort, said, row, own, worked from items order by id'),
  facts: own.all('select id, property, place, value from facts join items using (n) order by id, property, place'),
  uses: own.all('select id, named, step, says, due from uses order by id, named, step'),
  notices: own.all("select value from notes where name = 'notices'"),
});

/** All that a cache of this project has when it is made from nothing. */
export async function madeAnew(root: string): Promise<ReturnType<typeof everything>> {
  const fresh = new Database();
  await takeIn(fresh, root, INSTALLED());
  const all = everything(fresh);
  fresh.close();
  return all;
}
