/** The packed app, which `npm run app` makes. `npm run check` leaves this out, since not everybody has that. */
import { globSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { servingOn } from '#backend/calls/at-home.ts';
import { tell } from '#ways/tell.ts';
import { command, start } from './driven.ts';

const home = mkdtempSync(join(tmpdir(), 'glop-'));
const [project, other] = [join(home, 'Bakery'), join(home, 'Pier')];
afterAll(async () => {
  await tell(servingOn(home), 'end');
  rmSync(home, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 });
});

test('somebody who has only the app sees a project, in one window that nothing else gets into', async () => {
  for (const folder of [project, other]) mkdirSync(folder);
  await command(home, home, 'you', 'Ann');
  await command(home, project, 'init', 'Bakery');
  await command(home, project, 'add', 'task', 'Bake bread', '--requested-by', 'Ann');
  writeFileSync(join(project, 'Rye bröd.txt'), 'Rye');
  await command(home, project, 'comment', 'Bake bread', 'Like this', '--by', 'Ann', '--files', 'Rye bröd.txt');
  const { run, again, end } = await start(home, project);
  try {
    const page = (code: string) => run(`inPage(${JSON.stringify(code)})`);
    await expect.poll(() => page('document.body.innerText')).toContain('Bake bread');
    const address = await page('location.href');
    const high = `[navigator.windowControlsOverlay.getTitlebarAreaRect(), document.querySelector('header').getBoundingClientRect()]`;
    expect(await page(`${high}.map(({ height }) => height).join()`), 'the buttons of the window and the header').toBe(
      '55,55',
    );
    expect(await page('[typeof require, typeof process, ...Object.keys(glop)]')).toEqual([
      'undefined',
      'undefined',
      'chooseFolder',
      'showInFolder',
    ]);

    await page(`for (const target of ['_blank', '']) {
      const link = Object.assign(document.createElement('a'), { href: 'https://example.com/' + target, target });
      document.body.append(link);
      link.click();
    }`);
    await expect.poll(() => run('opened')).toEqual(['https://example.com/_blank', 'https://example.com/']);
    await run(`globalThis.chosen = ${JSON.stringify(other)}`);
    expect(await page('glop.chooseFolder().then(({ folder }) => folder)')).toBe(other);

    const [listed = ''] = globSync('glop/tasks/**/Rye bröd.txt', { cwd: project });
    const at = new URL(String(address)).searchParams.get('project');
    for (const path of ['glop/project.json', listed.replaceAll('\\', '/')])
      await page(`glop.showInFolder(${JSON.stringify(encodeURI(`/files/${at}/${path}`))})`);
    expect(await run('shown')).toEqual([join(project, listed)]);

    expect(await again()).toBe(0);
    expect(await run('electron.BrowserWindow.getAllWindows().length')).toBe(1);
    expect(await page('location.href')).toBe(address);
    expect(address).toContain(`project=${basename(project)}`);
  } finally {
    await end();
  }
});
