/** The packed app when somebody opens it while it still closes. */
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { command, endAll, start, startAlone } from './testing/driven.ts';

/** From now on the disk takes for ever. Then the window closes. */
const closing = `{
  process.getBuiltinModule('fs').promises.writeFile = () => new Promise(() => {});
  process.getBuiltinModule('module').syncBuiltinESMExports();
  setTimeout(() => electron.BrowserWindow.getAllWindows()[0].close());
  true;
}`;
/** The page takes this many milliseconds until it lets the window go. */
const holds = (time: number) =>
  `addEventListener('beforeunload', () => { for (const end = Date.now() + ${time}; Date.now() < end; ); }); true`;
afterEach(endAll);

test.for([
  ['the disk hangs', 0],
  ['its page still holds the window', 3000],
] as const)('it opens again when somebody wants that while %s, and never waits for ever', async ([, time]) => {
  const home = mkdtempSync(join(tmpdir(), 'glopper-'));
  const [project, other] = [join(home, 'Bakery'), join(home, 'Pier')];
  for (const folder of [project, other]) mkdirSync(folder);
  await command(home, home, 'you', 'Ann');
  await command(home, project, 'init', 'Bakery');
  await command(home, other, 'init', 'Pier');
  const { run, ended, end } = await start(home, project);
  try {
    await expect.poll(() => run(`inPage('document.title')`)).toContain('Bakery');
    await run(`inPage('location.hash = "#/work"; true')`); // which it has to save
    await run(`inPage(${JSON.stringify(holds(time))})`);
    await run(closing);
    const over = ended();
    const again = startAlone(home, '--project', other);
    expect(await over).toBe(0);
    // The next one saves where it is too
    await expect.poll(() => readFileSync(join(home, '.glopper/app/last-place.json'), 'utf8')).toContain('Pier');
    await startAlone(home, '--quit');
    await again;
  } finally {
    await startAlone(home, '--quit');
    await end();
  }
});
