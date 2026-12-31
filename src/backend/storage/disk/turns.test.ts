import { expect, onTestFinished, test } from 'vitest';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { textsAt } from './reading.ts';
import { InLine } from './turns.ts';

test('whoever waits for a project has it before a program that saves again at once', async () => {
  const root = newProject();
  onTestFinished(() => {
    remove(root);
  });
  const [mine, others] = [new InLine(root), new InLine(root)];
  const saving = await others.take();
  await expect(mine.take()).rejects.toThrow('another program is changing the project');
  await saving.letGo(false);
  await expect(others.take()).rejects.toThrow('another program is changing the project');
  await (await mine.take()).letGo(false);
  await (await others.take()).letGo(false);
});

test('whoever reads a file all the time never keeps a change of it from being saved', async () => {
  const root = newProject();
  onTestFinished(() => {
    remove(root);
  });
  const place = 'glopper/team/ann.json';
  put(root, place, '0');
  const reading = Array.from({ length: 2 }, async () => {
    for (let n = 0; n < 200; n += 1) await textsAt(root, [place]);
  });
  for (const n of [1, 2, 3]) {
    const turn = await new InLine(root).take();
    await turn.save([], [{ place, content: `${n}`, before: Buffer.from(`${n - 1}`) }]);
    await turn.letGo(true);
  }
  await Promise.all(reading);
  expect((await textsAt(root, [place])).get(place)).toBe('3');
});
