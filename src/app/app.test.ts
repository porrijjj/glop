/** The packed app, which `npm run app` makes. `npm run check` leaves this out, since not everybody has that. */
import {
  closeSync,
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { servingOn } from '#backend/calls/at-home.ts';
import { tell } from '#ways/tell.ts';
import { command, crash, node, program, sayVersion, start, updates } from './driven.ts';
import { feed, LAST, OFFLINE, tryFull } from './feed.ts';

const home = mkdtempSync(join(tmpdir(), 'glopper-'));
/** What the page is asked for: the link to a task, and where somebody writes a comment. */
const link = `[...document.links].find((one) => one.textContent.includes('Bake bread'))`;
const box = `document.querySelector('textarea')`;
/** What takes its place once it has words. */
const editor = `document.querySelector('[contenteditable=true]')`;
/** Presses a link to a website, both ways it can open. */
const leaving = `for (const target of ['_blank', '']) {
  const link = Object.assign(document.createElement('a'), { href: 'https://example.com/' + target, target });
  document.body.append(link);
  link.click();
}`;
/** Why nothing was copied or read. It has nothing to copy in the end, so what somebody has copied on this computer stays. */
const copying = `Promise.all([
  navigator.clipboard.write([new ClipboardItem({ 'text/plain': Promise.reject(new Error('none')) })]),
  navigator.clipboard.readText(),
].map((asked) => asked.catch(({ message }) => message.replace(/^.*: /u, ''))))`;
/** Restarts without a click, so nothing happens. */
const unasked = `(one) => { glopper.restartToUpdate(); return one.version; }`;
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
      '40,40',
    );
    expect(await page('[typeof require, typeof process, ...Object.keys(glopper)]')).toEqual([
      'undefined',
      'undefined',
      'chooseFolder',
      'showInFolder',
      'onUpdate',
      'lookForUpdate',
      'restartToUpdate',
      'unfinished',
      'unkept',
    ]);

    await page(leaving);
    await expect.poll(() => run('opened')).toEqual(['https://example.com/_blank', 'https://example.com/']);
    await run('focused()');
    expect(await page(copying)).toEqual(['none', 'Read permission denied.']);

    await run(`globalThis.chosen = ${JSON.stringify(other)}`);
    expect(await page('glopper.chooseFolder().then(({ folder }) => folder)')).toBe(other);

    const [listed = ''] = globSync('glopper/work/**/Rye bröd.txt', { cwd: project });
    const at = new URL(String(address)).searchParams.get('project');
    for (const path of ['glopper/project.json', listed.replaceAll('\\', '/')])
      await page(`glopper.showInFolder(${JSON.stringify(encodeURI(`/files/${at}/${path}`))})`);
    expect(await run('shown')).toEqual([join(project, listed)]);

    expect(await again()).toBe(0);
    expect(await run('electron.BrowserWindow.getAllWindows().length')).toBe(1);
    expect(await page('location.href')).toBe(address);
    expect(address).toContain(`project=${basename(project)}`);
  } finally {
    await end();
  }
});

test('the installer can close it and Glopper, and what somebody was writing is kept, also when Glopper has just crashed', async () => {
  const { run, quit, end } = await start(home, project);
  const page = (code: string) => run(`inPage(${JSON.stringify(code)})`);
  try {
    await expect.poll(() => page(`${link} !== undefined`)).toBe(true);
    await page(`${link}.click()`);
    await expect.poll(() => page(`${box} !== null`)).toBe(true);
    await crash(home);
    // With no time left until it closes
    await expect
      .poll(() => page(`${box}.focus(); document.execCommand('insertText', false, 'It rose twice.')`))
      .toBe(true);
    expect(await quit()).toBe(0);
    expect(readFileSync(join(home, '.glopper/drafts.json'), 'utf8')).toContain('It rose twice.');
    // Windows refuses this for as long as any of it runs
    for (const one of [program, node])
      await expect.poll(() => closeSync(openSync(one, 'a')), { timeout: 5000 }).toBeUndefined();
  } finally {
    await end();
  }
});

test('the installer can also close them while nobody can read where Glopper is', async () => {
  const { run, quit, end } = await start(home, project);
  const file = join(home, '.glopper/serve.json');
  const says = readFileSync(file);
  try {
    await expect.poll(() => run(`inPage('document.body.innerText')`)).toContain('Bake bread');
    writeFileSync(file, '{');
    expect(await quit()).toBe(0);
    for (const one of [program, node])
      await expect.poll(() => closeSync(openSync(one, 'a')), { timeout: 10_000 }).toBeUndefined();
  } finally {
    writeFileSync(file, says);
    await end();
  }
});

test('it opens where it was closed, and without what is gone since then', async () => {
  await command(home, project, 'add', 'task', 'Knead dough', '--requested-by', 'Ann');
  /** Where the page is once this is true there. */
  const visit = async (folder: string | undefined, isThere: string) => {
    const { run, quit, end } = await start(home, folder);
    const page = (code: string) => run(`inPage(${JSON.stringify(code)})`);
    try {
      await expect.poll(() => page(isThere)).toBe(true);
      const at = await page('location.search + location.hash');
      expect(await quit()).toBe(0);
      return String(at);
    } finally {
      await end();
    }
  };
  const dough = `[...document.links].find((one) => one.textContent.includes('Knead dough'))`;
  const left = await visit(project, `${dough}?.click(), location.hash.includes('over=')`);
  expect(left).toMatch(/^\?project=Bakery#.*over=record/u);
  const popup = `document.querySelector('dialog')?.innerText`;
  expect(await visit(undefined, `${popup}?.includes('Added to To do')`)).toBe(left);
  const [folder = ''] = globSync('glopper/work/**/knead-dough-*', { cwd: project });
  rmSync(join(project, folder), { recursive: true });
  const list = `document.body.innerText.includes('Bake bread') && ${popup} === undefined`;
  expect(await visit(undefined, list)).toBe(left.replace(/\?over=.*/u, ''));
});

test('a link of Glopper opens in the window however somebody presses it, and a page that crashed comes back', async () => {
  const { run, end } = await start(home, project);
  const page = (code: string) => run(`inPage(${JSON.stringify(code)})`);
  try {
    await expect.poll(() => page(`${link} !== undefined`)).toBe(true);
    const address = await page('location.href');
    for (const how of [`'click', { ctrlKey: true`, `'auxclick', { button: 1`]) {
      await page(`${link}.dispatchEvent(new MouseEvent(${how}, bubbles: true, cancelable: true }))`);
      await expect.poll(() => page('location.href')).not.toBe(address);
      await page('history.back()');
      await expect.poll(() => page(`${link} !== undefined && location.href`)).toBe(address);
    }
    expect(await run('opened')).toEqual([]);

    const contents = 'electron.BrowserWindow.getAllWindows()[0].webContents';
    await run(`new Promise((done) => {
      ${contents}.once('did-finish-load', () => done(true));
      ${contents}.forcefullyCrashRenderer();
    })`);
    await expect.poll(() => page(`${link} !== undefined && location.href`)).toBe(address);
  } finally {
    await end();
  }
});

/** So that it looks for updates like an installed one. */
const FROM = 'provider: github\nowner: porrijjj\nrepo: glopper\nupdaterCacheDirName: updates\n';

test.each([
  {
    version: '0.1.0-beta.1',
    releases: ['0.1.0-beta.2', '0.1.0-beta.1'],
    gets: ['v0.1.0-beta.2/beta.yml', 'v0.1.0-beta.2/latest.yml', 'v0.1.0-beta.2/install-glopper.exe'],
  },
  {
    version: '0.1.0-beta.2',
    releases: ['0.1.0', '0.1.0-beta.2'],
    gets: ['v0.1.0/latest.yml', 'v0.1.0/install-glopper.exe'],
  },
  { version: '0.1.0', releases: ['0.2.0-beta.1', '0.1.0'], gets: ['v0.1.0/latest.yml'] },
])('$version only gets what is for it from $releases', async ({ version, releases, gets }) => {
  const github = await feed(home, ...releases);
  const undo = sayVersion(version);
  writeFileSync(updates, FROM);
  const { run, end } = await start(home, project);
  try {
    await run(github.instead);
    const got = () => github.asked.flatMap(({ path }) => path.split('/download/').slice(1));
    await expect.poll(got, { timeout: 15_000 }).toEqual(gets);
  } finally {
    undo();
    rmSync(updates);
    github.end();
    await end();
  }
});

test('a download that is damaged by now is never run but downloaded again, and says so', async () => {
  const github = await feed(home, '900.0.0');
  writeFileSync(updates, FROM);
  const { run, end } = await start(home, project);
  const page = (code: string) => run(`inPage(${JSON.stringify(code)})`);
  try {
    await run(github.instead);
    await expect.poll(() => page('typeof glopper')).toBe('object');
    // The page asks too, while it loads, and then everybody hears the same once more
    const isNew = 'JSON.stringify(one) !== JSON.stringify(told.at(-1))';
    await page(`window.told = []; glopper.onUpdate((one) => ${isNew} && told.push(one)); glopper.lookForUpdate()`);
    writeFileSync(join(home, 'updates/pending/install-glopper.exe'), 'Rye');
    await page('glopper.restartToUpdate()');
    const why: unknown = expect.stringContaining('is missing or corrupted');
    const version = '900.0.0';
    const again = [
      { version, is: 'failed', why },
      { version, is: 'coming', why },
      { version, is: 'ready' },
    ];
    await expect.poll(() => page('told.slice(-3)')).toEqual(again);
    expect(existsSync(join(home, 'installed.txt'))).toBe(false);
  } finally {
    rmSync(updates);
    github.end();
    await end();
  }
});

test('an update is only installed after a click, keeps what somebody writes and what is left to update, and the app opens where they were', async () => {
  const [version, github] = ['900.0.0', await feed(home, '900.0.0')];
  writeFileSync(updates, FROM);
  const told = `new Promise((done) => { const end = glopper.onUpdate((one) => one?.is === 'ready' && (done(one), end())); })`;
  const { run, ended, end } = await start(home, project);
  const page = (code: string, isPressed = true) =>
    run(
      `electron.BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(${JSON.stringify(code)}, ${isPressed})`,
    );
  const why: unknown = expect.stringContaining('enough free disk space');
  let hash: unknown;
  try {
    await run(github.instead);
    await expect.poll(() => page(`${link} !== undefined`, false)).toBe(true);
    expect(await page(`glopper.lookForUpdate().then(() => ${told}).then(${unasked})`, false)).toBe(version);
    const said = JSON.stringify(github.asked);
    expect(said).toContain('00000000-0000-0000-0000-000000000000');
    for (const one of [basename(home), 'Ann', 'Bakery', String(await page('navigator.userAgent', false))])
      expect(said).not.toContain(one);
    await page(`${link}.click()`, false);
    await expect.poll(() => page(`${editor} !== null`, false)).toBe(true);
    hash = await page('location.hash', false);
    expect(existsSync(join(home, 'installed.txt')), 'nobody clicked yet').toBe(false);
    expect(await tryFull(home, page), 'it stays open').toEqual({ version, is: 'ready', stopped: { version, why } });
    await page(
      `${editor}.focus(); document.execCommand('insertText', false, 'Rye next.'); glopper.restartToUpdate(Promise.resolve(['flags'])); true`,
    );
    expect(await ended()).toBe(0);
    await expect.poll(() => existsSync(join(home, 'installed.txt'))).toBe(true);
    expect(readFileSync(join(home, 'installed.txt'), 'utf8')).toBe('--updated /S --force-run');
    expect(readFileSync(join(home, '.glopper/drafts.json'), 'utf8')).toContain('Rye next.');
    expect(readFileSync(join(home, '.glopper/app/update.json'), 'utf8')).toContain('"unfinished":["flags"]');
  } finally {
    await end();
  }

  // That installer changed nothing, so it is still the old one, as if the disk was full
  const after = await start(home, other, '--not-updated=room');
  const there = (code: string) => after.run(`inPage(${JSON.stringify(code)})`);
  try {
    await after.run(OFFLINE);
    await expect.poll(() => there('location.hash')).toBe(hash);
    await expect.poll(() => there(`${editor}?.textContent`)).toContain('Rye next.');
    expect(await there(LAST), 'without internet').toEqual({ version, is: 'failed', stopped: { version, why } });
  } finally {
    rmSync(updates);
    github.end();
    await after.end();
  }
});
