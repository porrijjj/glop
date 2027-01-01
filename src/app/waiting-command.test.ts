/** A command of the packed app that can run for days, and never keeps an update, the uninstaller or anybody else waiting. */
import { closeSync, mkdirSync, mkdtempSync, openSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { beforeAll, expect, test } from 'vitest';
import { command, commandFor, node, takeTurn } from './testing/driven.ts';

const home = mkdtempSync(join(tmpdir(), 'glopper-'));
const project = join(home, 'Bakery');
beforeAll(async () => {
  mkdirSync(project);
  await command(home, home, 'you', 'Ann');
  await command(home, project, 'init', 'Bakery');
  await command(home, project, 'add', 'task', 'Bake bread', '--requested-by', 'Ann', '--by', 'Ann');
});

/** By then it has looked at the project, and waits. */
const begun = () => pause(3000);
/** Windows refuses this for as long as it runs. */
const isFree = () => closeSync(openSync(node, 'r+'));

test.runIf(process.platform === 'win32')(
  'glopper wait ends by itself when an update or the uninstaller has the turn',
  async () => {
    const all = ['first', 'second'].map(() => commandFor(home, project, 'wait', '--by', 'Ann'));
    await begun();
    expect(isFree).toThrow('EBUSY');
    expect(await takeTurn()).toBe(true);
    const said: unknown = expect.stringMatching(
      /^(?:Waiting from now on, [^\n]+\n)?Glopper is closing, so waiting stopped\. Resume with glopper wait --after \S+\n$/u,
    );
    for (const { over } of all) expect(await over).toEqual([1, '', said]);
    await expect.poll(isFree, { timeout: 5000 }).toBeUndefined();
  },
);

test.runIf(process.platform === 'win32')('nothing of it goes on once somebody has stopped it', async () => {
  const { over, kill } = commandFor(home, project, 'wait', '--by', 'Ann');
  await begun();
  kill();
  await over;
  await expect.poll(isFree, { timeout: 5000 }).toBeUndefined();
});
