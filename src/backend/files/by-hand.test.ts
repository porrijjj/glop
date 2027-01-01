import fs, { readFileSync, writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, expect, onTestFinished, test } from 'vitest';
import * as formats from './formats.ts';
import * as places from './places.ts';
import { changeAlone } from './sample-change.ts';
import { addProject, addSample, newProject, remove } from './sample.ts';

const root = newProject();
addProject(root);
const sample = await changeAlone(root, (all) => addSample(root, all, 'lantern'));
afterAll(() => {
  remove(root);
});

const eggs = () => places.textOf(sample.eggs.place);
const about = (words: string) => (now: formats.ByHandWork) => ({ ...now, about: words });

test('nothing takes the place of what somebody else changed by hand at the same time', async () => {
  const file = join(root, eggs());
  const mine = readFileSync(file, 'utf8').replace('Six of them.', 'Changed by hand.');
  const save = () =>
    changeAlone(root, (all) => {
      all.edit(formats.ownByHand, eggs(), (now) => {
        writeFileSync(file, mine); // by then it was read
        return about('Ten.')(now);
      });
    });
  await expect(save).rejects.toThrow('Try again');
  expect(readFileSync(file, 'utf8')).toBe(mine);
});

/** Does something as soon as the system refused to move anything to this place. */
function onceRefused(place: string, act: () => void): void {
  const { renameSync } = fs;
  const again = (move: typeof renameSync) => {
    fs.renameSync = move;
    syncBuiltinESMExports();
  };
  again((from, to) => {
    try {
      renameSync(from, to);
    } catch (error) {
      if (to === place) {
        again(renameSync);
        act();
      }
      throw error;
    }
  });
  onTestFinished(() => {
    again(renameSync);
  });
}

// Elsewhere nobody has to wait for whoever has a file open
test.runIf(process.platform === 'win32')('nor what somebody wrote while Glopper waited until it may', async () => {
  const file = join(root, eggs());
  const mine = readFileSync(file, 'utf8').replace('Changed by hand.', 'Changed once more.');
  // SQLite keeps everybody from moving a file that it has open, as many other programs do
  const open = new DatabaseSync(file);
  open.prepare('pragma user_version'); // only now it has it open
  onceRefused(file, () => {
    writeFileSync(file, mine);
    open.close();
  });
  const save = () =>
    changeAlone(root, (all) => {
      all.edit(formats.ownByHand, eggs(), about('Ten.'));
    });
  await expect(save).rejects.toThrow('Try again');
  expect(open.isOpen).toBe(false);
  expect(readFileSync(file, 'utf8')).toBe(mine);
});
