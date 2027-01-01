import { promises } from 'node:fs';
import { join } from 'node:path';
import { expect, onTestFinished, test } from 'vitest';
import { fewAtATime } from '#backend/files/few.ts';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { wholeOf } from '#backend/storage/whole.ts';
import { Disk } from './disk.ts';

/** So many that the system would lose some of what it says about them. */
const MANY = 1500;
const HOURS_AGO = Date.now() / 1000 - 5 * 3600;

/** What makes the system say something about a folder as soon as somebody opens it. */
const TOLD: readonly (readonly [string, (folder: string) => Promise<unknown>])[] = [
  ['that nobody opened for hours', (folder) => promises.utimes(folder, HOURS_AGO, HOURS_AGO)],
  ['that were just made', (folder) => promises.mkdir(join(folder, 'activity'))],
];

test.runIf(process.platform === 'win32').each(TOLD)(
  'a look through folders %s loses no message, and what changes meanwhile is named',
  async (_which, change) => {
    const root = newProject();
    put(root, '.glopper/lock.db', '');
    const folders = Array.from({ length: MANY }, (_, n) => `glopper/work/2026-02/bread-${n}`);
    const changed = folders.filter((_, n) => n % 500 === 0).map((folder) => `${folder}/work.json`);
    for (const place of changed) put(root, place, '{}');
    await fewAtATime(folders, async (name) => {
      const folder = join(root, name);
      await promises.mkdir(folder, { recursive: true });
      await change(folder);
    });
    const [named, lost]: [Set<string>, true[]] = [new Set(), []];
    const disk = new Disk(root);
    const listening = await disk.listen({
      onNews: (place) => named.add(place),
      onLost: () => lost.push(true),
      onOver: () => {},
    });
    onTestFinished(async () => {
      listening.close();
      await fewAtATime(folders, (folder) => promises.rm(join(root, folder), { recursive: true }));
      remove(root);
    });
    const look = wholeOf(disk);
    for (const place of changed) await promises.writeFile(join(root, place), '{ "name": "Rye" }');
    await look;
    expect(await listening.isUpToDate()).toBe(true);
    expect(lost).toEqual([]);
    expect([...named]).toEqual(expect.arrayContaining(changed));
    expect(named.size).toBeLessThan(MANY / 10);
  },
);
