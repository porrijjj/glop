import { expect, test } from 'vitest';
import { Messages } from './messages.ts';
import { newProject, remove } from './sample.ts';

test.runIf(process.platform === 'win32')('Windows no longer speaks of a folder that is gone', async () => {
  const root = newProject();
  const messages = new Messages(root);
  remove(root);
  await expect.poll(() => messages.isOver).toBe(true);
});
