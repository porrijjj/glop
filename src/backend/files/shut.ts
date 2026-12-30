/** Tells what nobody may look into right now from what was just deleted. */
const GONE = new Set(['ENOENT', 'ENOTDIR']);

/** Why nobody can read something now, as a code such as `EBUSY`. `ENOENT` is one that is gone. */
export interface NotRead {
  readonly code: string;
}

/** Whether nothing is there, rather than something that nobody may look at. */
export const isGone = ({ code }: NotRead): boolean => GONE.has(code);

/** What the system says about something, or its code for why nobody may look. Nothing when it was just deleted. */
export type Answer<Of> = Of | string | undefined;

/** The code that the system gave. Anything else that went wrong is thrown again. */
export function codeOf(error: unknown): string {
  if (!(error instanceof Error && 'code' in error)) throw error;
  return String(error.code);
}

export function whyShut(error: unknown): string | undefined {
  const code = codeOf(error);
  return GONE.has(code) ? undefined : code;
}

export function asked<Of>(ask: () => Of): Answer<Of> {
  try {
    return ask();
  } catch (error) {
    return whyShut(error);
  }
}
