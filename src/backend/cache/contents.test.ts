/** What a storage says of listed files comes later than everything else, and others go on meanwhile. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Done } from '#backend/files/done.ts';
import { fingerprint } from '#backend/files/read-on-computer.ts';
import { fill, put, remove, taskNamed } from '#backend/files/sample.ts';
import { Database } from './database.ts';
import type { How } from './how.ts';
import { ALONE, look, opened, seenIn, waited } from './sample-open.ts';
import { everything, madeAnew, RandomProject } from './sample.ts';
import { fileAt } from './stored.ts';
import { takeWhole } from './take-whole.ts';

let root: string;
let mine: ReturnType<typeof opened>;
let file: string;
beforeEach(() => {
  ({ root } = new RandomProject(1));
  const text = { ...taskNamed('Whisk'), files: [{ path: 'files/a.txt' }] };
  const { place } = fill(root, (all) => all.record(text, { what: 'created', to: 'to-do' }));
  file = `${place}/files/a.txt`;
  put(root, file, 'the first');
  mine = opened(root);
});
afterEach(() => {
  mine.close();
  remove(root);
});

test('a listed file that another Glopper took in meanwhile never becomes what it was before', async () => {
  const other = opened(root);
  await look(mine);
  put(root, file, 'older');
  const { seen, looks } = await seenIn(mine);
  const meanwhile = vi.fn<() => Promise<unknown>>(() => {
    put(root, file, 'the newest'); // again and again
    return look(other);
  });
  meanwhile.mockResolvedValueOnce('nothing'); // so that this one has read the file by then
  const change: How['change'] = async (steps) => {
    await meanwhile();
    return ALONE.change(steps);
  };
  await takeWhole(mine.taking, seen, { looks, how: { ...ALONE, change } });
  other.close();
  expect(mine.ask(({ db }) => fileAt(db, file)?.found?.sha256)).toBe(fingerprint(`${root}/${file}`));
});

test('a first look that waits for files halfway gives the same as one that begins again', async () => {
  const db = new Database();
  const how: How = { ...ALONE, change: (steps) => waited(steps()), first: new Done(() => {}) };
  await takeWhole({ ...mine.taking, db }, (await seenIn(mine)).seen, { looks: { since: '', names: new Map() }, how });
  expect(everything(db)).toEqual(await madeAnew(root));
  db.close();
});
