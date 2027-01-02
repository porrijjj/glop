/** An HTML file that runs in the packed app, such as a game, can do no more than in a browser. `npm run check` leaves this out. */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { command, endAll, start } from './testing/driven.ts';

const home = mkdtempSync(join(tmpdir(), 'glopper-'));
afterEach(endAll);

/** What a game tries, each as if somebody had just clicked. */
const TRIES = {
  own: `fetch('level.txt').then((one) => one.text())`,
  glopper: '[typeof glopper, typeof require, typeof process].join()',
  page: 'top.glopper.chooseFolder()',
  window: `window.open('https://example.com/')`,
  camera: 'navigator.mediaDevices.getUserMedia({ video: true })',
  microphone: 'navigator.mediaDevices.getUserMedia({ audio: true })',
  read: 'navigator.clipboard.readText()',
  copy: `navigator.clipboard.writeText('From the game')`,
  tell: 'Notification.requestPermission()',
};
const inTurn = `(async (tries) => {
  const said = {};
  for (const [name, does] of Object.entries(tries)) said[name] = await does().then(String, () => 'refused');
  return said;
})({ ${Object.entries(TRIES)
  .map(([name, code]) => `${name}: async () => ${code}`)
  .join()} })`;
/** The game has the focus, as if the window was in front. Without it the clipboard is closed to everybody. */
const focusedInside = `(async () => {
  const { debugger: page } = electron.BrowserWindow.getAllWindows()[0].webContents;
  const inside = new Promise((done) => page.on('message', (_, what, { sessionId }) => what === 'Target.attachedToTarget' && done(sessionId)));
  await page.sendCommand('Target.setAutoAttach', { autoAttach: true, flatten: true, waitForDebuggerOnStart: false });
  await page.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true }, await inside);
})()`;

test('a game runs in the app, and gets neither the computer nor what the page has of Glopper', async () => {
  const [project, build] = [join(home, 'Harbor'), join(home, 'build')];
  for (const folder of [project, build]) mkdirSync(folder);
  writeFileSync(join(build, 'index.html'), '<!doctype html><title>Harbor level</title><canvas></canvas>');
  writeFileSync(join(build, 'level.txt'), 'The harbor');
  await command(home, home, 'you', 'Ann');
  await command(home, project, 'init', 'Harbor');
  await command(home, project, 'add', 'task', 'Play it', '--requested-by', 'Ann', '--by', 'Ann');
  await command(home, project, 'comment', 'Play it', 'Like this', '--by', 'Ann', '--files', build);
  const { run, end } = await start(home, project);
  try {
    const rocket = `document.querySelector('[aria-label="Start Harbor level"]')`;
    await expect.poll(() => run(`inPage(\`${rocket} !== null\`)`)).toBe(true);
    await run('focused()');
    await run(`inPage(\`${rocket}.click()\`)`);
    const game = 'electron.BrowserWindow.getAllWindows()[0].webContents.mainFrame.framesInSubtree[2]';
    await expect.poll(() => run(`${game}?.executeJavaScript('document.title')`)).toBe('Harbor level');
    const close = `document.querySelector('dialog [aria-label="Close"]').getBoundingClientRect().right`;
    const room = 'navigator.windowControlsOverlay.getTitlebarAreaRect().right';
    expect(await run(`inPage(\`${close} <= ${room}\`)`), 'Close is beside the buttons of the window').toBe(true);
    await run(focusedInside);
    expect(await run(`${game}.executeJavaScript(${JSON.stringify(inTurn)}, true)`)).toEqual({
      own: 'The harbor',
      glopper: 'undefined,undefined,undefined',
      page: 'refused',
      window: 'null',
      camera: 'refused',
      microphone: 'refused',
      read: 'refused',
      copy: 'refused',
      tell: 'denied',
    });
    expect(await run('opened')).toEqual([]);
  } finally {
    await end();
  }
});
