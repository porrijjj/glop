import { expect, onTestFinished, test } from 'vitest';
import { Messages } from './messages.ts';
import { newProject, put, remove } from './sample.ts';

test.runIf(process.platform === 'win32')('Windows no longer speaks of a folder that is gone', async () => {
  const root = newProject();
  const messages = new Messages(root);
  remove(root);
  await expect.poll(() => messages.isOver).toBe(true);
});

test.runIf(process.platform === 'win32')(
  'what another program wrote right before a change is known to it',
  async () => {
    const root = newProject();
    put(root, '.glopper/lock.db', '');
    const messages = new Messages(root);
    onTestFinished(() => {
      messages.close();
      remove(root);
    });
    put(root, 'glopper/project.json', '{}');
    expect(await messages.isUpToDate()).toBe(true);
    expect([...messages.heap.take(true).names.keys()]).toContain('glopper/project.json');
  },
);
