import { expect, onTestFinished, test } from 'vitest';
import { newProject, remove } from '#backend/files/sample.ts';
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
