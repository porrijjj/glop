/** Starts threads, and is what one of them has of whoever started it. */
import { parentPort, Worker, workerData } from 'node:worker_threads';

/** Marks what Glopper gives a thread, since others can start one with the same program. */
const OURS = 'glopper';

/** A thread ended before it was done. Another one can start again. */
export class Stopped extends Error {
  override name = 'Stopped';
}

interface Hears<Said> {
  readonly onSaid: (said: Said) => void;
  /** Also when somebody ended it. */
  readonly onEnd: (why: Stopped) => void;
}

export interface Thread<Asked> {
  readonly ask: (asked: Asked) => void;
  readonly end: () => void;
}

/** Starts one that never keeps this program from ending. */
export function startThread<Asked, Said>(file: string, given: unknown, { onSaid, onEnd }: Hears<Said>): Thread<Asked> {
  const thread = new Worker(file, { workerData: { [OURS]: given } });
  thread.unref();
  thread.on('message', onSaid);
  thread.on('error', (cause) => {
    onEnd(new Stopped('The thread that looks at the project failed', { cause }));
  });
  thread.on('exit', () => {
    onEnd(new Stopped('The thread that looks at the project ended'));
  });
  return {
    ask: (asked) => {
      thread.postMessage(asked);
    },
    end: () => void thread.terminate(),
  };
}

interface Inside<Given, Asked, Said> {
  readonly given: Given;
  readonly say: (said: Said) => void;
  readonly hear: (onAsked: (asked: Asked) => void) => void;
  /** From then on nothing is heard, so the thread ends once it has nothing left to do. */
  readonly leave: () => void;
}

/** What this thread has when `startThread` started it. */
export function insideThread<Given, Asked, Said>(): Inside<Given, Asked, Said> | undefined {
  const port = parentPort;
  const data: unknown = workerData;
  if (!port || typeof data !== 'object' || data === null || !(OURS in data)) return undefined;
  return {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- both sides of a thread are ours
    given: data[OURS] as Given,
    say: (said) => {
      port.postMessage(said);
    },
    hear: (onAsked) => {
      port.on('message', onAsked);
    },
    leave: () => {
      port.close();
    },
  };
}
