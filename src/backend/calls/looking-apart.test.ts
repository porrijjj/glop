import { expect, onTestFinished, test } from 'vitest';
import type { Now } from '#backend/cache/now.ts';
import { INSTALLED } from '#backend/cache/sample-extension.ts';
import { RandomProject } from '#backend/cache/sample.ts';
import type { Change } from '#backend/files/change.ts';
import { changeAlone } from '#backend/files/sample-change.ts';
import { fill, put, remove, taskNamed } from '#backend/files/sample.ts';
import { Here } from './here.ts';
import { THREAD } from './looking-program.ts';
import { pause } from './patience.ts';

const names = ({ db }: Now) => db.all<[string]>("select name from items where kind <> 'activity'").flat();
const add = (name: string) => (all: Change) => all.record(taskNamed(name), { what: 'created', to: 'to-do' });

/** A project whose files a thread looks at, which `program` can start in its own way. */
function opened(threadIn: (root: string) => string = () => THREAD) {
  const { root } = new RandomProject(1);
  const here = new Here([{ id: 'bakery', folder: root }], INSTALLED, root, {
    isThorough: true,
    thread: threadIn(root),
  });
  onTestFinished(() => {
    here.close();
    remove(root);
  });
  return { root, here };
}

/** Puts one in a project that does this. */
function program(folder: string, does: string): string {
  put(folder, 'thread.mjs', does);
  return `${folder}/thread.mjs`;
}

function damage(root: string): void {
  put(root, '.glopper/cache.db-wal', '');
  put(root, '.glopper/cache.db', 'not a database '.repeat(9999));
}

/** Asks for the version as a page does, until this name is there. */
const until = (here: Here, name: string) =>
  expect
    .poll(async () => {
      await here.version('bakery');
      return here.ask('bakery', names);
    })
    .toContain(name);

test('what others change shows while a page is open, and what somebody changes here at once', async () => {
  const { root, here } = opened();
  await here.look('bakery');
  await here.version('bakery');
  await changeAlone(root, add('Rye'));
  await until(here, 'Rye');
  await here.change('bakery', (_, all) => {
    add('Oats')(all);
    return () => {};
  });
  expect(await here.ask('bakery', names)).toContain('Oats');
});

test('another thread takes over from one that ended, and one that never works is said to be wrong', async () => {
  const { root, here } = opened((folder) => {
    const flag = JSON.stringify(`${folder}/once`);
    return program(
      folder,
      `import fs from 'node:fs';
      if (fs.existsSync(${flag})) await import(${JSON.stringify(`file:///${THREAD.replaceAll('\\', '/')}`)});
      else { fs.writeFileSync(${flag}, ''); process.exit(1); }`,
    );
  });
  await here.look('bakery');
  await changeAlone(root, add('Rye'));
  await until(here, 'Rye');
  const { here: other } = opened((folder) => program(folder, 'process.exit(1);'));
  await expect(other.look('bakery')).rejects.toThrow('ended');
  await expect(other.version('bakery')).rejects.toThrow('ended');
});

test('a cache that is damaged while a thread looks at the project is made again', async () => {
  const { root, here } = opened();
  await here.look('bakery');
  const before = await here.ask('bakery', names);
  damage(root);
  await changeAlone(root, add('Rye'));
  await until(here, 'Rye');
  expect(await here.ask('bakery', names)).toEqual(expect.arrayContaining(before));
});

test('a cache that turns out to be damaged during a look is made again too', async () => {
  // What a look found comes later, so the cache is closed by then
  const { root, here } = opened((folder) =>
    program(
      folder,
      `import { parentPort } from 'node:worker_threads';
      const say = parentPort.postMessage.bind(parentPort);
      parentPort.postMessage = (said) => ('looked' in said ? setTimeout(say, 200, said) : say(said));
      await import(${JSON.stringify(`file:///${THREAD.replaceAll('\\', '/')}`)});`,
    ),
  );
  await here.look('bakery');
  const looks = [here.look('bakery'), here.look('bakery')];
  await pause(100);
  damage(root);
  await changeAlone(root, add('Rye'));
  await until(here, 'Rye');
  await expect(Promise.all(looks)).resolves.toHaveLength(2);
});

test('a change waits for the look that goes on after something was lost, and needs no other one after that', async () => {
  // The first look is over at once and says that something was lost, and a third one would never end
  const { root, here } = opened((folder) =>
    program(
      folder,
      `import { parentPort } from 'node:worker_threads';
      const say = parentPort.postMessage.bind(parentPort);
      // On a slow disk the system names a sign late, and without one it would need a third look
      const wait = setTimeout;
      globalThis.setTimeout = (work, time, ...given) => wait(work, time === 500 ? 15_000 : time, ...given);
      let looks = 0;
      parentPort.postMessage = (said) => {
        if (!('looked' in said)) return say(said);
        looks += 1;
        if (looks === 1) [said, { heard: new Map(), isLost: true }].forEach((one) => say(one));
        if (looks === 2) wait(say, 500, said);
      };
      await import(${JSON.stringify(`file:///${THREAD.replaceAll('\\', '/')}`)});`,
    ),
  );
  await here.look('bakery');
  await pause(100); // until that is heard
  const look = here.look('bakery');
  await pause(200); // it has seen all files by then, so it misses what somebody adds by hand
  fill(root, add('Rye'));
  const known = await here.change('bakery', (now) => {
    const before = names(now);
    return () => before;
  });
  expect(known).toContain('Rye');
  await look;
});

test('a command waits until a Glopper that lost something has looked at everything, and never looks beside it', async () => {
  const { root, here } = opened((folder) =>
    program(
      folder,
      `import { parentPort } from 'node:worker_threads';
      const say = parentPort.postMessage.bind(parentPort);
      let hasLost = false;
      parentPort.postMessage = (said) => {
        if ('looked' in said && !hasLost) say({ heard: new Map(), isLost: true });
        hasLost ||= 'looked' in said;
        say(said);
      };
      await import(${JSON.stringify(`file:///${THREAD.replaceAll('\\', '/')}`)});`,
    ),
  );
  await here.look('bakery');
  fill(root, add('Rye'));
  const command = new Here([{ id: 'bakery', folder: root }], INSTALLED, root, {
    thread: program(`${root}/.glopper`, 'process.exit(1);'), // so its own look would fail
    asksOther: here.known,
  });
  onTestFinished(() => {
    command.close();
  });
  expect(await command.ask('bakery', names)).toContain('Rye');
});

/** Its thread doesn't hear of the first sign that somebody leaves, and can't look at everything twice. */
const missing = (then: string) =>
  opened((folder) =>
    program(
      folder,
      `import fs from 'node:fs';
      import { syncBuiltinESMExports } from 'node:module';
      import { parentPort } from 'node:worker_threads';
      const [watch, say] = [fs.watch, parentPort.postMessage.bind(parentPort)];
      let [end, hasLooked] = [undefined, false];
      fs.watch = (root, how, hear) => watch(root, how, (what, name) => {
        if (!name?.includes('sign-') || performance.now() > end) return hear(what, name);
        end ??= performance.now() + 300; // the next sign comes later than that
        ${then}
      });
      syncBuiltinESMExports();
      parentPort.postMessage = (said) => {
        const failed = { kind: 'other', message: 'Looked twice', typed: '', isFinal: false };
        say('looked' in said && hasLooked ? { n: said.n, failed } : said);
        hasLooked ||= 'looked' in said;
      };
      await import(${JSON.stringify(`file:///${THREAD.replaceAll('\\', '/')}`)});`,
    ),
  );

test.runIf(process.platform === 'win32')(
  'a sign that is only late never leads to a look at everything, and what was lost always does',
  async () => {
    const [late, lost] = [missing(''), missing('hear(what, null);')];
    const change = async ({ root, here }: typeof late) => {
      await here.look('bakery');
      fill(root, add('Rye'));
      return here.change('bakery', (now) => {
        const known = names(now);
        return () => known;
      });
    };
    expect(await change(late)).toContain('Rye');
    await expect(change(lost)).rejects.toThrow('Looked twice');
  },
);
