import { once } from 'node:events';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { afterAll, expect, test } from 'vitest';
import * as formats from './formats.ts';
import * as places from './places.ts';
import { addProject, addSample, newProject, remove } from './sample.ts';
import { change } from './save.ts';

const root = newProject();
addProject(root);
const sample = change(root, (all) => addSample(root, all, 'lantern'));
afterAll(() => {
  remove(root);
});

const eggs = () => places.textOf('tasks', sample.eggs.place);
const about = (words: string) => (now: formats.Task) => ({ ...now, about: words });

test('nothing takes the place of what somebody else changed by hand at the same time', () => {
  const file = join(root, eggs());
  const mine = readFileSync(file, 'utf8').replace('Six of them.', 'Changed by hand.');
  const save = () => {
    change(root, (all) => {
      all.edit(formats.task, eggs(), about('Ten.'));
      writeFileSync(file, mine);
    });
  };
  expect(save).toThrow('Try again');
  expect(readFileSync(file, 'utf8')).toBe(mine);
});

// Elsewhere nobody has to wait for whoever has a file open
test.runIf(process.platform === 'win32')('nor what somebody wrote while Glopper waited until it may', async () => {
  const file = join(root, eggs());
  const mine = readFileSync(file, 'utf8').replace('Changed by hand.', 'Changed once more.');
  // SQLite keeps everybody from moving a file that it has open, as many other programs do
  const holding = new Worker(
    `const { parentPort, workerData } = require('node:worker_threads');
    const open = new (require('node:sqlite').DatabaseSync)(workerData.file);
    parentPort.postMessage('open');
    setTimeout(() => {
      require('node:fs').writeFileSync(workerData.file, workerData.mine);
      open.close();
    }, 300);`,
    { eval: true, workerData: { file, mine } },
  );
  await once(holding, 'message');
  expect(() => {
    change(root, (all) => {
      all.edit(formats.task, eggs(), about('Ten.'));
    });
  }).toThrow('Try again');
  expect(readFileSync(file, 'utf8')).toBe(mine);
});
