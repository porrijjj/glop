/** Waits until files can be reached. */
const SOON = 1000;

const answers = async () => (await fetch('/', { method: 'HEAD', cache: 'no-store' }).catch(() => null))?.ok === true;

async function untilBack(): Promise<boolean> {
  let wasAway = false;
  while (!(await answers())) {
    wasAway = true;
    await new Promise((done) => {
      setTimeout(done, SOON);
    });
  }
  return wasAway;
}

/** One question for all who wait. */
let back: Promise<boolean> | undefined;

async function untilOnline(): Promise<boolean> {
  if (navigator.onLine) return false;
  await new Promise((done) => {
    addEventListener('online', done, { once: true });
  });
  return true;
}

/** Those of Glopper, or those on other websites. Gives whether they couldn't be reached. */
export function reach(from: 'glopper' | 'elsewhere'): Promise<boolean> {
  if (from === 'elsewhere') return untilOnline();
  back ??= untilBack().finally(() => {
    back = undefined;
  });
  return back;
}
