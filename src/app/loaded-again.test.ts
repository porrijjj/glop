/** The page in the packed app when somebody loads it again. */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { servingOn } from '#backend/calls/at-home.ts';
import { tell } from '#ways/tell.ts';
import { command, start } from './driven.ts';

const home = mkdtempSync(join(tmpdir(), 'glopper-'));
const project = join(home, 'Bakery');
const link = `[...document.links].find((one) => one.textContent.includes('Bake bread'))`;
afterAll(async () => {
  await tell(servingOn(home), 'end');
  rmSync(home, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 });
});

test('it asks before the page is loaded again while a file is still on its way', async () => {
  mkdirSync(project);
  await command(home, home, 'you', 'Ann');
  await command(home, project, 'init', 'Bakery');
  await command(home, project, 'add', 'task', 'Bake bread', '--requested-by', 'Ann');
  const { run, end } = await start(home, project);
  const page = (code: string) => run(`inPage(${JSON.stringify(code)})`);
  const again = () => page('setTimeout(() => location.reload()); true');
  const adds = `(() => {
    document.querySelector('textarea')?.focus();
    const [field, all] = [document.querySelector('input[type=file]'), new DataTransfer()];
    if (!field) return false;
    window.fetch = () => new Promise(() => {}); // so it never arrives
    all.items.add(new File(['Eggs'], 'list.txt'));
    field.files = all.files;
    return field.dispatchEvent(new Event('change', { bubbles: true }));
  })()`;
  try {
    await run(`Object.assign(globalThis, { asked: [], answer: 0 });
      electron.dialog.showMessageBoxSync = (_, { detail }) => { asked.push(detail); return answer; }; true`);
    await expect.poll(() => page(`${link} !== undefined`)).toBe(true);
    await run('focused()'); // or the box never opens
    await page(`${link}.click()`);
    await expect.poll(() => page(adds)).toBe(true);
    await expect.poll(() => page('document.body.innerText')).toContain('list.txt');
    await again();
    await expect.poll(() => run('asked')).toEqual([expect.stringContaining('list.txt')]);
    expect(await page('document.body.innerText')).toContain('list.txt');
    await run('answer = 1');
    await again();
    await expect
      .poll(() => page(`${link} !== undefined && !document.body.innerText.includes('list.txt')`).catch(() => false))
      .toBe(true);
  } finally {
    await end();
  }
});
