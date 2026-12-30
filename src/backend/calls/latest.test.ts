import { expect, onTestFinished, test } from 'vitest';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import { lookAtOnce } from '#backend/storage/disk/at-once.ts';
import { holdOpen, put, remove, rename } from '#backend/files/sample.ts';
import { Asking } from './ask-all.ts';
import { Here } from './here.ts';
import { Working } from './sample-steps.ts';
import { THREAD } from './looking-program.ts';

const base = { name: 'Lantern lantern-0', part: 'base' };
const FILE = 'art/lantern-0/base.txt';

/** A project that only hears from the system what changes, with a file that somebody set to In review and that passed. `onDisk` is its name there. */
async function inReview(onDisk = FILE) {
  const { root } = new RandomProject(1);
  put(root, FILE, 'Flour');
  rename(root, FILE, onDisk);
  const here = new Here([{ id: 'bakery', folder: root }], INSTALLED, root, { isThorough: true, thread: THREAD });
  onTestFinished(() => {
    here.close();
    remove(root);
  });
  const asking = new Asking(here, 'bakery');
  const working = new Working(asking);
  const revision = await working.send(base, [FILE]);
  await working.taste(base, revision);
  return { root, here, approve: () => working.review(base, revision) };
}

test('nobody sets a step to Done with a file that a program has written into and still holds open', async () => {
  const { root, approve } = await inReview();
  onTestFinished(holdOpen(root, FILE, 'Sugar'));
  await expect(approve()).rejects.toThrow('Files changed since it was set to In review');
});

test.runIf(process.platform === 'win32')('nor one that has other capitals on the disk', async () => {
  const { root, approve } = await inReview('art/lantern-0/Base.txt');
  put(root, 'art/lantern-0/Base.txt', 'Sugar');
  await expect(approve()).rejects.toThrow('Files changed since it was set to In review');
});

test('a change about a file that is another one each time ends, and nothing is saved', async () => {
  const { root, here } = await inReview();
  const before = [...lookAtOnce(root).files.keys()];
  let words = 'Flour';
  const change = here.change('bakery', (now, all) => {
    words += ' and more';
    put(root, FILE, words);
    now.look(FILE);
    all.make('glopper/work/note.txt', words);
    return () => {};
  });
  await expect(change).rejects.toThrow('still being written');
  expect([...lookAtOnce(root).files.keys()]).toEqual(before);
});
