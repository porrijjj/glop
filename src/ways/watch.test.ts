import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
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

const NEVER = 60_000;
const SOON = 3000;
/** Whoever presses Ctrl+C once the second one runs. */
const press = async () => {
  await vi.waitFor(() => {
    expect(existsSync(join(folder, 'second.txt'))).toBe(true);
  }, SOON);
  process.emit('SIGINT');
};

test.each([
  { why: 'too long', patience: SOON, during: () => Promise.resolve() },
  { why: 'stopped', patience: NEVER, during: press },
])('a tool that is stopped ($why) takes the program it started with it', async ({ why, patience, during }) => {
  const ending = watch(process.execPath, ['-e', FIRST], { folder, patience, still: () => {} });
  await during();
  expect(await ending).toMatchObject({ why, said: 'Started' });
  const second = Number(readFileSync(join(folder, 'second.txt'), 'utf8'));
  await vi.waitFor(() => {
    expect(isRunning(second)).toBe(false);
  });
});
