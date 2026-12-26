/** Tells what nobody may look into right now from what was just deleted. */
const GONE = new Set(['ENOENT', 'ENOTDIR']);

/** What the system says about something, or its code for why nobody may look. Nothing when it was just deleted. */
export type Answer<Of> = Of | string | undefined;

export function whyShut(error: unknown): string | undefined {
  if (!(error instanceof Error && 'code' in error)) throw error;
  const code = String(error.code);
  return GONE.has(code) ? undefined : code;
}

export function asked<Of>(ask: () => Of): Answer<Of> {
  try {
    return ask();
  } catch (error) {
    return whyShut(error);
  }
}
