/** Programs that the packed app starts. */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeAll, expect, test } from 'vitest';
import { command, endAll, start } from './testing/driven.ts';

const home = mkdtempSync(join(tmpdir(), 'glopper-'));
const [project, tools] = [join(home, 'Harbor'), join(home, 'Tools')];
const [blender, batch, told] = [join(tools, 'blender.exe'), join(tools, 'blender.bat'), join(tools, 'told.json')];
const krita = join(tools, 'krita.exe');
const [game, came] = [join(project, 'Build/Harbor.exe'), join(tools, 'Came.exe')];
const loads = join(tools, 'loads.js');
const dock = join(project, 'maps/dock.blend');
/** Node runs whatever it opens, so this says what the program got. */
const SAYS = `require('node:fs').writeFileSync(${JSON.stringify(told)}, JSON.stringify(process.argv.slice(1)))`;

beforeAll(async () => {
  for (const folder of [join(project, 'maps'), join(project, 'Build'), tools]) mkdirSync(folder, { recursive: true });
  for (const one of [blender, krita, game]) copyFileSync(process.execPath, one);
  writeFileSync(batch, '');
  writeFileSync(came, 'CAME');
  writeFileSync(loads, SAYS.replace('process.argv.slice(1)', '[process.cwd(), ...process.argv.slice(1)]'));
  for (const name of ['dock.blend', 'build.py', 'other.blend']) writeFileSync(join(project, 'maps', name), SAYS);
  await command(home, home, 'you', 'Ann');
  await command(home, project, 'init', 'Harbor');
  for (const name of ['Widen dock', 'Open harbor'])
    await command(home, project, 'add', 'task', name, '--requested-by', 'Ann', '--by', 'Ann');
  for (const file of ['maps/build.py', 'maps/dock.blend'])
    await command(home, project, 'comment', 'Widen dock', file, '--by', 'Ann', '--program', 'Blender', '--files', file);
  // The card shows the first one that somebody can start
  await command(home, project, 'comment', 'Open harbor', '--by', 'Ann', '--files', came, '--files', game);
});
afterEach(endAll);

const rocketOf = (name: string) => `document.querySelector('[aria-label="Start ${name}"]')`;
const rocket = rocketOf('dock.blend');
const button = (words: string) =>
  `[...document.querySelectorAll('button')].find((one) => one.innerText === '${words}')`;

async function open() {
  const { run, end } = await start(home, project);
  const page = (code: string) => run(`inPage(${JSON.stringify(code)})`);
  /** The same while nobody presses anything. */
  const alone = (code: string) =>
    run(`electron.BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(${JSON.stringify(code)})`);
  await expect.poll(() => alone(`Boolean(${rocket})`)).toBe(true);
  return { run, end, page, alone };
}

async function started() {
  await expect.poll(() => readFileSync(told, 'utf8')).toBe(JSON.stringify([dock]));
  rmSync(told);
}

test('a program that somebody chose starts with the file they pressed, and asks first until they say otherwise', async () => {
  const { run, end, page } = await open();
  const says = () => page('document.body.innerText');
  try {
    await page(`${rocket}.click()`);
    await expect.poll(says).toContain('Where is Blender?');
    await run(`globalThis.chosen = ${JSON.stringify(batch)}`);
    await page(`${button('Choose program')}.click()`);
    await expect.poll(says).toContain('ends in .exe');
    await run(`globalThis.chosen = ${JSON.stringify(krita)}`);
    await page(`${button('Choose program')}.click()`);
    await expect.poll(says).toContain('Opens maps/dock.blend with krita.exe');
    await run(`globalThis.chosen = ${JSON.stringify(blender)}`);
    await page(`${button('Change program')}.click()`);
    await expect.poll(says).not.toContain('krita.exe');
    expect(existsSync(told), 'started before somebody said so').toBe(false);
    await page(`document.querySelector('[type=checkbox]').click()`);
    await page(`${button('Start')}.click()`);
    await started();
    await page(`${rocket}.click()`);
    await started();

    await page(`document.querySelector('[aria-label=Settings]').click()`);
    await expect.poll(says).toContain('Programs');
    await page(`[...document.links].find((one) => one.innerText === 'Programs').click()`);
    await expect.poll(says).toContain('Ask again');
    await page(`${button('Ask again')}.click()`);
    await expect.poll(says).toContain('No programs start without asking.');
    // The page says so before it is saved
    await expect.poll(() => readFileSync(join(home, '.glopper/programs.json'), 'utf8')).toContain('"unasked": []');
    await page(`document.querySelector('dialog [aria-label=Close]').click()`);
    await page(`${rocket}.click()`);
    await expect.poll(says).toContain('Start Blender?');
  } finally {
    await end();
  }
});

test('nothing starts without a click, without a question for a script, or that nobody attached with this program', async () => {
  const { run, end, page, alone } = await open();
  try {
    const id = String(new URL(String(await alone('location.href'))).searchParams.get('project'));
    const asked = (file: string, program = 'Blender') => JSON.stringify({ url: `/files/${id}/maps/${file}`, program });
    expect(await alone(`glopper.start(${asked('dock.blend')})`)).toBe(null);
    await run(`globalThis.chosen = ${JSON.stringify(blender)}`);
    const script = { is: 'asks', opens: 'maps/build.py', program: 'blender.exe', canRemember: false };
    expect(await page(`glopper.chooseProgram(${asked('build.py')})`)).toEqual(script);
    for (const wrong of [asked('other.blend'), asked('dock.blend', 'Krita')])
      expect(await page(`glopper.start(${wrong})`)).toEqual({ why: 'File not found' });
    expect(await page(`glopper.start(${asked('build.py')}, { unasked: false })`), 'nobody was asked').toEqual(script);
    expect(existsSync(told)).toBe(false);
  } finally {
    await end();
  }
});

test('a program that the project builds starts in its own folder and asks each time, and one from elsewhere never does', async () => {
  const { run, end, page } = await open();
  const says = () => page('document.body.innerText');
  try {
    await expect.poll(() => page(`Boolean(${rocketOf('Harbor.exe')})`)).toBe(true);
    expect(await page(`Boolean(${rocketOf('Came.exe')})`)).toBe(false);
    await run(`process.env.NODE_OPTIONS = ${JSON.stringify(`--require "${loads.replaceAll('\\', '/')}"`)}`);
    for (const _ of [1, 2]) {
      await page(`${rocketOf('Harbor.exe')}.click()`);
      await expect.poll(says).toContain('Runs Build/Harbor.exe');
      expect(existsSync(told), 'started before somebody said so').toBe(false);
      await page(`${button('Start')}.click()`);
      await expect.poll(() => readFileSync(told, 'utf8')).toBe(JSON.stringify([join(project, 'Build')]));
      await expect.poll(says).not.toContain('Runs Build/Harbor.exe');
      rmSync(told);
    }
  } finally {
    await end();
  }
});
