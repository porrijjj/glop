/** What is planned for the steps of a record or of a part, once somebody plans one of them. */
import type { StagedWork } from '#backend/files/formats.ts';
import type { Uses } from './used-called.ts';

type Steps = StagedWork['steps'];

interface Planned {
  readonly after: readonly string[] | undefined;
  readonly uses: Uses | undefined;
}

/**
 * These steps with one that waits for others and uses others, or what it did of that before. With `isHeld` its extension has it
 * wait for the whole too, and then it says so when it waits for nothing.
 */
export function withPlan(steps: Steps, stage: string, { after, uses }: Planned, isHeld: boolean): Steps {
  const known = steps.find((one) => one.stage === stage);
  const { after: before, uses: used, ...line } = known ?? { stage };
  const waits = after ?? before;
  const using = uses ?? used ?? [];
  const step = {
    ...line,
    ...(waits && (waits.length > 0 || isHeld) && { after: [...new Set(waits)] }),
    ...(using.length > 0 && { uses: using }),
  };
  return known ? steps.map((one) => (one === known ? step : one)) : [...steps, step];
}
