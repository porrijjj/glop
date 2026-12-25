/** Asks for small pictures from a thread of its own, one after the other. */

/** Making its drawing surface takes long, so the thread stays for the next one, and then gives all its memory back. */
const STAYS = 20_000;

let worker: Worker | undefined;
let leaving: ReturnType<typeof setTimeout> | undefined;
/** The one before, which has to be done first. */
let last: Promise<unknown> = Promise.resolve();

function end(): void {
  worker?.terminate();
  worker = undefined;
}

function ask(content: Blob, beside: ReadonlyMap<string, Blob>): Promise<Blob> {
  clearTimeout(leaving);
  const own = (worker ??= new Worker(new URL('draw.ts', import.meta.url), { type: 'module' }));
  return new Promise<Blob>((resolve, reject) => {
    const fail = () => {
      end(); // the next one starts anew
      reject(new Error("The small picture can't be drawn"));
    };
    own.addEventListener('message', ({ data }: MessageEvent<Blob | null>) => (data ? resolve(data) : fail()), {
      once: true,
    });
    own.addEventListener('error', fail, { once: true });
    own.postMessage({ content, beside });
  }).finally(() => {
    leaving = setTimeout(end, STAYS);
  });
}

export function draw(content: Blob, beside: ReadonlyMap<string, Blob>): Promise<Blob> {
  const mine = last.then(() => ask(content, beside));
  last = mine.catch(() => null);
  return mine;
}
