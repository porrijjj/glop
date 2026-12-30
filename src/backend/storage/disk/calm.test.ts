import { promises, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { expect, onTestFinished, test } from 'vitest';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { wholeOf } from '#backend/storage/whole.ts';
import { Disk } from './disk.ts';

/** So many that the system would lose some of what it says about them. */
const MANY = 3000;

test.runIf(process.platform === 'win32')(
  'a look through folders that nobody opened for hours loses no message, and what changes meanwhile is named',
  async () => {
    const root = newProject();
    put(root, '.glopper/lock.db', '');
    const folders = Array.from({ length: MANY }, (_, n) => `glopper/work/2026-02/bread-${n}`);
    for (const folder of folders) put(root, `${folder}/work.json`, '{}');
    const old = Date.now() / 1000 - 5 * 3600;
    for (const folder of folders) utimesSync(join(root, folder), old, old);
    const [named, lost]: [Set<string>, true[]] = [new Set(), []];
    const disk = new Disk(root);
    const listening = await disk.listen({
      onNews: (place) => named.add(place),
      onLost: () => lost.push(true),
      onOver: () => {},
    });
    onTestFinished(() => {
      listening.close();
      remove(root);
    });
    const changed = folders.filter((_, n) => n % 500 === 0).map((folder) => `${folder}/work.json`);
    const look = wholeOf(disk);
    for (const place of changed) await promises.writeFile(join(root, place), '{ "name": "Rye" }');
    await look;
    expect(await listening.isUpToDate()).toBe(true);
    expect(lost).toEqual([]);
    expect([...named]).toEqual(expect.arrayContaining(changed));
    expect(named.size).toBeLessThan(MANY / 10);
  },
);
