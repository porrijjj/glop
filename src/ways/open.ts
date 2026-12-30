/** Opens the page of a project, and starts a Glopper that answers it when there is none. */
import { once } from 'node:events';
import { mkdir, open } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { isNewerThan, servedOn, spawn } from '#backend/calls/at-home.ts';
import { Refused } from '#backend/calls/refusal.ts';
import { type Answered, type Asked, tell } from './tell.ts';

const LOG = '.glopper/serve.log';
/** For how long somebody waits until it has started. */
const PATIENCE = 15_000;
const PAUSE = 100;
/** For how long an older Glopper can take to save what the page changed last. */
const SAVING = 5 * 60_000;

type Asks = Parameters<typeof tell> extends [unknown, ...infer Rest] ? Rest : never;

const failed = (home: string) =>
  new Refused(
    `Could not open the dashboard because Glopper failed to start. Try again in a moment. If it still does not start, see ${join(home, LOG)} for details`,
  );

/** Asks again until it has started. It can have gone to another port. None when it takes too long. */
export async function onceStarted(home: string, ...asks: Asks): Promise<Answered | undefined> {
  const end = performance.now() + PATIENCE;
  while (performance.now() < end) {
    const serving = await servedOn(home); // none before it has started for the first time
    const answer = serving && (await tell(serving, ...asks));
    if (answer) return answer;
    await pause(PAUSE);
  }
  return undefined;
}

/**
 * An address that lets one browser in, once. `asks` says where it leads. Without a folder it is the place where somebody was last.
 * `start` starts a Glopper that goes on by itself.
 */
export async function addressFor(home: string, asks: Asked, start: () => Promise<void>): Promise<string> {
  const serving = await servedOn(home);
  const known = serving && (await tell(serving, 'open', asks));
  const isOld = known !== undefined && isNewerThan(known.version);
  if (serving && isOld) await tell(serving, 'end', {}, SAVING);
  if (!known || isOld) await start();
  const answer = known && !isOld ? known : await onceStarted(home, 'open', asks);
  if (!answer) throw failed(home);
  const { address, refused } = answer;
  if (address === undefined) throw new Refused(refused ?? 'Could not open the dashboard');
  return address;
}

/** What this command was started with. */
const itself = () => [process.execPath, ...process.execArgv, process.argv[1] ?? ''] as const;

/**
 * Starts `glopper serve` apart from this one. What goes wrong there is in a file, from its last start on. `glopper`
 * starts the command.
 */
export async function startServing(
  home: string,
  glopper: readonly [program: string, ...words: string[]] = itself(),
): Promise<void> {
  const [program, ...words] = glopper;
  const file = join(home, LOG);
  await mkdir(dirname(file), { recursive: true }); // it isn't there before the first start
  const log = await open(file, 'w');
  try {
    // It can also throw at once, such as while an update holds the program
    const started = spawn(program, [...words, 'serve'], {
      cwd: home, // or nobody could move or delete the folder somebody is in
      detached: true,
      stdio: ['ignore', log.fd, log.fd],
      windowsHide: true,
    });
    await once(started, 'spawn');
    started.unref();
  } catch (error) {
    await log.write(String(error)); // such as when a virus scanner took the program away
    throw failed(home);
  } finally {
    await log.close();
  }
}

/** What opens an address in the browser somebody uses, on each system. */
const OPENS: Readonly<Record<string, readonly [string, ...string[]]>> = {
  win32: ['rundll32', 'url.dll,FileProtocolHandler'],
  darwin: ['open'],
};

/** Gives whether there was a browser. */
export function browse(address: string): Promise<boolean> {
  const [program, ...before] = OPENS[process.platform] ?? ['xdg-open'];
  const { promise, resolve } = Promise.withResolvers<boolean>();
  spawn(program, [...before, address], { stdio: 'ignore' })
    .on('error', () => {
      resolve(false);
    })
    .on('exit', (code) => {
      resolve(code === 0);
    });
  return promise;
}
