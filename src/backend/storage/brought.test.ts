/** Files in a folder outside of a project, on a drive that sleeps. */
import { promises } from 'node:fs';
import { afterAll, afterEach, expect, test, vi } from 'vitest';
import { Folders } from '#backend/files/folders.ts';
import { Studio } from '#backend/files/sample-outside.ts';
import { withBrought } from './brought.ts';
import { storageOf } from './storage-of.ts';

const studio = new Studio();
afterAll(studio.end);
afterEach(() => vi.restoreAllMocks());

test('a drive that sleeps is only asked once, and nothing else waits for it', async () => {
  for (const place of ['Game/readme.txt', 'Art/color.txt']) studio.put(place, 'Brown');
  const folders = new Folders([], [{ name: 'Art', folder: studio.at('Art') }]);
  const files = withBrought(storageOf(studio.at('Game')), folders);
  const { promise: sleeps, reject: wake } = Promise.withResolvers<never>();
  const asked = vi.spyOn(promises, 'stat').mockImplementationOnce(() => sleeps);

  const color = files.listed(['Art:color.txt']);
  expect((await files.listed(['readme.txt'])).get('readme.txt')).toHaveProperty('size', 5);
  const late = new Map([['Art:color.txt', { code: 'LATE' }]]);
  expect(await color).toEqual(late);
  asked.mockClear();
  const began = performance.now();
  expect([await files.listed(['Art:color.txt']), await files.read('Art:color.txt', () => {})]).toEqual([
    late,
    { code: 'LATE' },
  ]);
  expect(performance.now() - began).toBeLessThan(1000);
  expect(asked).not.toHaveBeenCalled();

  wake(new Error('Nobody took the drive out'));
  await expect.poll(async () => (await files.listed(['Art:color.txt'])).get('Art:color.txt')).toHaveProperty('size', 5);
});
