import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { newProject, remove } from '#backend/calls/sample.ts';
import { watch } from './watch.ts';

let folder = '';
beforeEach(() => {
  folder = newProject();
});
afterEach(() => {
  remove(folder);
});

const isRunning = (id: number) => {
  try {
    return process.kill(id, 0);
  } catch {
    return false;
  }
};

/** Says who it is and never ends. */
const SECOND = "require('fs').writeFileSync('second.txt', String(process.pid)); setInterval(() => {}, 1000)";
const FIRST = `console.log('Started'); require('child_process').spawn(process.execPath, ['-e', ${JSON.stringify(SECOND)}], { stdio: 'inherit' }); setInterval(() => {}, 1000)`;

/** Much longer than two programs need to start, also on a busy computer. */
const PATIENCE = 600_000;
/** How long something may take here. */
const SOON = 15_000;

test.each([
  { why: 'too long', stop: () => vi.advanceTimersByTime(PATIENCE) },
  { why: 'stopped', stop: () => process.emit('SIGINT') },
])('a tool that is stopped ($why) takes the program it started with it', async ({ why, stop }) => {
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  onTestFinished(() => void vi.useRealTimers());
  const ending = watch(process.execPath, ['-e', FIRST], { folder, patience: PATIENCE, still: () => {} });
  await vi.waitFor(() => {
    expect(existsSync(join(folder, 'second.txt'))).toBe(true);
  }, SOON);
  stop();
  expect(await ending).toMatchObject({ why, said: 'Started' });
  const second = Number(readFileSync(join(folder, 'second.txt'), 'utf8'));
  await vi.waitFor(() => {
    expect(isRunning(second)).toBe(false);
  }, SOON);
});
