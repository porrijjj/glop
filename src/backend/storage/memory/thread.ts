/**
 * Stands in for the `thread.ts` of Glopper in tests. A real thread has a memory of its own, without the project of the test, so
 * the program runs in this one. Both sides still get only copies, later and in the order in which they were sent.
 */
import type { insideThread as realInside, startThread as realStart } from '#backend/files/thread.ts';

export class Stopped extends Error {
  override name = 'Stopped';
}

/** Tests can put another clock in place of this one. */
const later = setImmediate;

interface Inside {
  readonly given: unknown;
  readonly say: (said: unknown) => void;
  readonly hear: (onAsked: (asked: unknown) => void) => void;
  readonly leave: () => void;
}
/** Those whose program begins. All run the same one, so it doesn't matter which of them takes which. */
const beginning: Inside[] = [];
let count = 0;

/** Sends something to the other side for as long as the thread goes on. Nothing is lost that comes before somebody hears there. */
function sender(isOver: () => boolean) {
  const { promise: hears, resolve: hear } = Promise.withResolvers<(sent: unknown) => void>();
  const arrive = async (sent: unknown) => {
    const onSent = await hears;
    if (!isOver()) onSent(sent);
  };
  const send = (sent: unknown) => {
    const copy: unknown = structuredClone(sent);
    later(() => void arrive(copy));
  };
  return { send, hear };
}

export const startThread: typeof realStart = (file, given, { onSaid, onEnd }) => {
  let isOver = false;
  const [asks, says] = [sender(() => isOver), sender(() => isOver)];
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- both sides of a thread are ours
  says.hear(onSaid as (said: unknown) => void);
  const end = (cause?: unknown) => {
    if (isOver) return;
    isOver = true;
    later(onEnd, new Stopped('The thread that looks at the project ended', { cause }));
  };
  beginning.push({ given: structuredClone(given), say: says.send, hear: asks.hear, leave: end });
  count += 1;
  import(`${file}?thread=${count}`).catch(end); // under another name each time, so that it runs again
  return { ask: asks.send, end };
};

export const insideThread: typeof realInside = <Given, Asked, Said>() =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same
  beginning.shift() as ReturnType<typeof realInside<Given, Asked, Said>>;
