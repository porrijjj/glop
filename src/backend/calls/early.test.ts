/** What shows while somebody looks at the files of a project for the first time, in a cache that knows it from before. */
import { expect, onTestFinished, test } from 'vitest';
import type { Now } from '#backend/cache/now.ts';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import type { Change } from '#backend/files/change.ts';
import { fill, put, remove, taskNamed } from '#backend/files/sample.ts';
import { Here } from './here.ts';
import { Asking } from './ask-all.ts';
import { THREAD } from './looking-program.ts';
import { pause } from './patience.ts';

const names = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();
const add = (name: string) => (all: Change) => all.record(taskNamed(name), { what: 'created', to: 'to-do' });

/** A look at everything goes through the folder of the team too. This one waits there for `glopper.go`, and ends when that says so. */
const WAITS = (root: string) => `import fs from 'node:fs';
  import { resolve } from 'node:path';
  const [go, read] = [${JSON.stringify(`${root}/.glopper/glopper.go`)}, fs.promises.readdir];
  fs.promises.readdir = async (folder, ...how) => {
    if (resolve(folder) === resolve(${JSON.stringify(root)}, 'glopper/team')) {
      while (!fs.existsSync(go)) await new Promise((wait) => setTimeout(wait, 20));
      if (fs.readFileSync(go, 'utf8') === 'end') process.exit(1);
    }
    return read(folder, ...how);
  };
  await import(${JSON.stringify(`file:///${THREAD.replaceAll('\\', '/')}`)});`;

/** One that somebody opens again. `change` is what happened since, and `go` lets the look go on. */
async function openedAgain(change: (root: string) => void = () => {}) {
  const { root } = new RandomProject(1);
  const old = fill(root, add('Rye'));
  const at = [{ id: 'bakery', folder: root }];
  const before = new Here(at, INSTALLED, root);
  const version = await before.look('bakery');
  before.close();
  change(root);
  put(root, '.glopper/waits.mjs', WAITS(root));
  const here = new Here(at, INSTALLED, root, { isThorough: true, thread: `${root}/.glopper/waits.mjs` });
  const go = () => put(root, '.glopper/glopper.go', '');
  onTestFinished(() => {
    go();
    here.close();
    remove(root);
  });
  return { root, here, old, version, go };
}

/** Opens a record as the page does. */
const showing = (here: Here, name: string) => new Asking(here, 'bakery').show({ name });

/** Whether it is over by now. */
function isOver(work: Promise<unknown>): Promise<boolean> {
  const over = work.then(
    () => true,
    () => true,
  );
  return Promise.race([over, pause(300).then(() => false)]);
}

const rename = (root: string, { place }: { readonly place: string }, name: string) =>
  put(root, `${place}/work.json`, JSON.stringify({ format: 4, ...taskNamed(name) }));

test('what was known last shows at once, and whatever decides something waits for the look', async () => {
  const { root, here, go } = await openedAgain((folder) => fill(folder, add('Oats')));
  expect(await here.show('bakery', names)).toContain('Rye');
  expect(await here.show('bakery', names)).not.toContain('Oats');
  const command = new Here([{ id: 'bakery', folder: root }], INSTALLED, root, { asksOther: here.known });
  onTestFinished(() => {
    command.close();
  });
  const known = [here.ask('bakery', names), command.ask('bakery', names)];
  const changed = here.change('bakery', (now, all) => {
    const before = names(now);
    add('Salt')(all);
    return () => before;
  });
  expect(await Promise.all([...known, changed].map(isOver))).toEqual([false, false, false]);
  go();
  for (const one of [...known, changed]) expect(await one).toContain('Oats');
  expect(await here.show('bakery', names)).toContain('Salt');
});

test('a look that finds nothing new changes no version, so nothing is asked again', async () => {
  const { here, version, go } = await openedAgain();
  expect(await here.version('bakery')).toBe(version);
  go();
  await here.look('bakery');
  expect(await here.version('bakery')).toBe(version);
});

test('the files of a record that somebody opens are looked at before all others', async () => {
  const { root, here, old } = await openedAgain();
  rename(root, old, 'Rye bread');
  expect((await showing(here, old.id)).row.name).toBe('Rye');
  await expect.poll(() => here.show('bakery', names)).toContain('Rye bread');
  expect(here.isEarly('bakery')).toBe(true);
});

test('what is missing in what was known last is only refused after the look', async () => {
  const { root, here, go } = await openedAgain();
  const oats = fill(root, add('Oats'));
  const opened = showing(here, oats.id);
  expect(await isOver(opened)).toBe(false);
  go();
  expect((await opened).row.name).toBe('Oats');
});

test('a cache that turns out to be damaged meanwhile is made again', async () => {
  const { root, here, go } = await openedAgain();
  await here.version('bakery');
  put(root, '.glopper/cache.db-wal', '');
  put(root, '.glopper/cache.db', 'not a database '.repeat(9999));
  const shown = here.show('bakery', names);
  go();
  expect(await shown).toContain('Rye');
  expect(await here.ask('bakery', names)).toContain('Rye');
});

test('when the look fails, whoever asks hears why, and what was known last no longer shows', async () => {
  const { root, here } = await openedAgain();
  await here.version('bakery');
  put(root, '.glopper/glopper.go', 'end');
  await expect(here.look('bakery')).rejects.toThrow('ended');
  await expect(here.version('bakery')).rejects.toThrow('ended');
  expect(here.isEarly('bakery')).toBe(false);
});
