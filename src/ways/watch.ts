/** Runs a program that nobody sees, and never longer than it may. Whatever stops it also stops all that it started. */
import { spawn } from '#backend/calls/at-home.ts';
import type { Watching } from '#backend/calls/validate.ts';

const MINUTE = 60_000;
/** How much of what it printed anybody reads. The end says what went wrong. */
const MOST = 2000;
/** What it started can hold on to what it printed into long after it has ended. */
const AFTER = 1000;

const isWindows = process.platform === 'win32';

/** Windows knows who started what only while that runs, so everything goes at once. Elsewhere they are one group. */
function end(id: number): void {
  if (isWindows) {
    spawn('taskkill', ['/pid', String(id), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).on('error', () => {
      process.kill(id);
    });
    return;
  }
  try {
    process.kill(-id, 'SIGKILL');
  } catch {
    // It ended by itself meanwhile
  }
}

/** Calls `stop` when it takes too long or somebody stops Glopper. Gives how to end that. */
function minding(patience: number, still: (minutes: number) => void, stop: (why: 'too long' | 'stopped') => void) {
  let minutes = 0;
  const ticking = setInterval(() => {
    minutes += 1;
    still(minutes);
  }, MINUTE);
  const late = setTimeout(stop, patience, 'too long');
  const stopped = () => {
    stop('stopped');
  };
  process.on('SIGINT', stopped).on('SIGTERM', stopped);
  return () => {
    clearInterval(ticking);
    clearTimeout(late);
    process.off('SIGINT', stopped).off('SIGTERM', stopped);
  };
}

export const watch: Watching['watch'] = (program, args, { folder, patience, still }) => {
  const { promise, resolve, reject } = Promise.withResolvers<Awaited<ReturnType<Watching['watch']>>>();
  const child = spawn(program, args, {
    cwd: folder,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    detached: !isWindows, // so that it leads a group of its own
  });
  let said = '';
  let why: 'by itself' | 'too long' | 'stopped' = 'by itself';
  const over = minding(patience, still, (because) => {
    why = because;
    if (child.pid !== undefined) end(child.pid);
  });
  const hear = (text: string) => {
    said = (said + text).slice(-MOST);
  };
  child.stdout.setEncoding('utf8').on('data', hear);
  child.stderr.setEncoding('utf8').on('data', hear);
  const done = (code: number | null) => {
    over();
    child.stdout.destroy();
    child.stderr.destroy();
    resolve({ code: code ?? undefined, why, said: said.trim() });
  };
  child
    .on('error', (error) => {
      over();
      reject(error);
    })
    .on('exit', (code) => {
      setTimeout(done, AFTER, code).unref();
    })
    .on('close', done);
  return promise;
};
