import { expect, onTestFinished, test, vi } from 'vitest';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { Messages } from './messages.ts';

const listener = () => ({
  onNews: vi.fn<(place: string) => void>(),
  onLost: vi.fn<() => void>(),
  onOver: vi.fn<() => void>(),
});

test.runIf(process.platform === 'win32')('Windows no longer speaks of a folder that is gone', async () => {
  const root = newProject();
  const { onNews, onLost, onOver } = listener();
  const messages = new Messages(root, { onNews, onLost, onOver });
  remove(root);
  await expect.poll(() => onOver.mock.calls.length).toBe(1);
  expect(await messages.isElsewhere()).toBe(true);
});

test.runIf(process.platform === 'win32')(
  'what another program wrote right before a change is known to it',
  async () => {
    const root = newProject();
    put(root, '.glopper/lock.db', '');
    const { onNews, onLost, onOver } = listener();
    const messages = new Messages(root, { onNews, onLost, onOver });
    onTestFinished(() => {
      messages.close();
      remove(root);
    });
    put(root, 'glopper/project.json', '{}');
    expect(await messages.isUpToDate()).toBe(true);
    expect(onNews.mock.calls.map(([place]) => place)).toContain('glopper/project.json');
  },
);
