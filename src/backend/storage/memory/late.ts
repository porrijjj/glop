/**
 * Has every answer come late, only for tests. Nobody may count on one being there at once, or on two coming in the order in
 * which somebody asked.
 */
import { createHash } from 'node:crypto';

/**
 * How many milliseconds each takes, up to half of that more or less. Without it each only lets others go first. How long and
 * how often is mixed.
 */
const LATE = Number(process.env['GLOPPER_LATE'] ?? 0);
const MOST = 6;
const BYTE = 256;
/** Another one mixes them in another way. */
const { GLOPPER_SEED = '1' } = process.env;
/** Tests can put another clock in place of these. */
const [wait, letOthers] = [setTimeout, setImmediate];

const mixed = { test: '', count: 0 };
/** The same test gets the same mix each time, so a mistake comes back. */
export function mixFor(test: string): void {
  Object.assign(mixed, { test, count: 0 });
}

export async function pause(): Promise<void> {
  mixed.count += 1;
  const [number = 0] = createHash('sha256').update(`${GLOPPER_SEED} ${mixed.test} ${mixed.count}`).digest();
  if (LATE > 0) {
    await new Promise((go) => {
      wait(go, LATE * (0.5 + number / BYTE));
    });
    return;
  }
  for (let times = number % MOST; times > 0; times -= 1)
    await new Promise((go) => {
      letOthers(go);
    });
}

/** What it says is from when it answers, not from when somebody asked. */
export const late =
  <Takes extends readonly unknown[], Of>(answer: (...takes: Takes) => Of | Promise<Of>) =>
  async (...takes: Takes): Promise<Of> => {
    await pause();
    return answer(...takes);
  };
