/** Drives the packed app from outside, for its test. Nothing of it ever shows, and it opens nothing else on this computer. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { servedOn, spawn, tell } from '#ways/for-app.ts';
import { watch } from './watched.ts';

const { platform, env } = process;
const packed = join(import.meta.dirname, '../../../dist/app/win-unpacked');
export const program = join(packed, 'glopper.exe');
export const node = join(packed, 'resources/node.exe');
const glopper = join(packed, 'bin/glopper.exe');
/** Says where updates are. Only an installed app has one, so a test takes it away again. */
export const updates = join(packed, 'resources/app-update.yml');

/** Lets the app think it is another version. Gives what undoes that. */
export function sayVersion(version: string): () => void {
  const about = join(packed, 'resources/app/package.json');
  const says = readFileSync(about, 'utf8');
  writeFileSync(about, says.replace(/"version":"[^"]*"/u, `"version":"${version}"`));
  return () => {
    writeFileSync(about, says);
  };
}

/** As if somebody has only this app: no Node, and nothing of ours. */
const envOf = (home: string) => ({
  SystemRoot: env['SystemRoot'],
  TEMP: env['TEMP'],
  DISPLAY: env['DISPLAY'],
  PATH: join(env['SystemRoot'] ?? '/usr', platform === 'win32' ? 'System32' : 'bin'),
  HOME: home,
  USERPROFILE: home,
  APPDATA: home,
  LOCALAPPDATA: home,
  GLOPPER_HOME: home,
});

/** How a program ended. */
function exitOf(child: ReturnType<typeof spawn>): Promise<number | null> {
  const { promise, resolve } = Promise.withResolvers<number | null>();
  child.on('exit', resolve);
  return promise;
}

/** Runs a command as somebody does in a terminal. */
export async function command(home: string, folder: string, ...argv: string[]): Promise<void> {
  const child = spawn(glopper, argv, { cwd: folder, env: envOf(home), stdio: ['ignore', 'ignore', 'pipe'] });
  const [code, said] = await Promise.all([exitOf(child), text(child.stderr)]);
  if (code !== 0) throw new Error(`glopper ${argv.join(' ')} ended with ${code}: ${said}`);
}

/** Starts one that goes on for a while. `over` gives how it ended, with all that it said. */
export function commandFor(home: string, folder: string, ...argv: string[]) {
  const child = spawn(glopper, argv, { cwd: folder, env: envOf(home), stdio: ['ignore', 'pipe', 'pipe'] });
  const over = Promise.all([exitOf(child), text(child.stdout), text(child.stderr)]);
  return { over, kill: () => child.kill() };
}

/**
 * Takes the turn of an update or the uninstaller for ten seconds at most, as `installer.nsh` does. Gives whether no command
 * ran any more by then, so that it could go on.
 */
export async function takeTurn(): Promise<boolean> {
  const app = packed.toLowerCase().replaceAll('\\', '/');
  const script = `$turn = New-Object Threading.Mutex($true, 'Local\\Glopper updates ${app}'); $one = $null
    foreach ($i in 1..40) {
      if (-not [Threading.EventWaitHandle]::TryOpenExisting('Local\\Glopper runs ${app}', [ref]$one)) { 'free'; exit }
      $one.Dispose(); Start-Sleep -Milliseconds 250
    }`;
  const { stdout } = spawn('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], {
    stdio: ['ignore', 'pipe', 'ignore'],
    windowsHide: true,
  });
  return (await text(stdout)).trim() === 'free';
}

/** Ends the Glopper behind the app as if it had crashed. */
export async function crash(home: string): Promise<void> {
  const at = `127.0.0.1:${(await servedOn(home))?.port} `;
  const { stdout } = spawn('netstat', ['-ano', '-p', 'tcp'], { stdio: ['ignore', 'pipe', 'ignore'] });
  const all = (await text(stdout)).split('\n');
  const own = all.find((line) => line.includes(at) && line.includes('LISTENING'));
  process.kill(Number(own?.trim().split(/\s+/u).at(-1)));
}

/** What ends each app that was started, and the home folders of all. */
const running = new Set<() => Promise<unknown>>();
const homes = new Set<string>();

/**
 * Ends every app and the Glopper behind it. For after each test, which can have run out of time. An app whose test was stopped
 * ends by itself, and so does its Glopper after a while.
 */
export async function endAll(): Promise<void> {
  await Promise.all([...running].map((end) => end()));
  for (const home of homes)
    try {
      const serving = await servedOn(home); // none when it never started one
      if (serving) await tell(serving, 'end');
    } catch {
      // Nobody can read where it is
    }
  homes.clear();
}

/** What tests start the app with: it never shows. */
const UNSEEN = ['--hidden', '--disable-gpu'];

/** Starts the app without watching it, so it can start itself again. Gives how that one ended. */
export function startAlone(home: string, ...argv: readonly string[]): Promise<number | null> {
  return exitOf(spawn(program, [...UNSEEN, ...argv], { cwd: home, env: envOf(home), stdio: 'ignore' }));
}

/** Starts the app. */
async function open(home: string, argv: readonly string[]) {
  const child = spawn(program, ['--inspect-brk=0', ...argv], {
    cwd: home, // where there is no other package that is called electron
    env: envOf(home),
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  const over = exitOf(child);
  const end = () => {
    child.kill();
    return over;
  };
  running.add(end);
  homes.add(home);
  void over.then(() => running.delete(end));
  const { run, leave } = await watch(child.stderr);
  /** Waits until it has ended by itself. */
  const ended = () => {
    leave(); // it waits for whoever watches it
    return over;
  };
  return { run, ended, end };
}

/** Starts it, at a project or where it was last. `run` runs code in its main process, where `inPage` runs some in the page. */
export async function start(home: string, folder?: string, ...more: readonly string[]) {
  const argv = [...UNSEEN, ...(folder === undefined ? [] : ['--project', folder]), ...more];
  const { run, ended, end } = await open(home, argv);
  /** Starts it once more, and gives how that one ended. */
  const again = async () => (await open(home, argv)).ended();
  /** As the installer does. */
  const quit = async () => {
    const ending = ended();
    await (await open(home, ['--quit'])).ended();
    return ending;
  };
  return { run, again, ended, quit, end };
}
