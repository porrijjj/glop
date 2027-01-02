/** Tells what nobody may look into right now from what was just deleted. */
const GONE = new Set(['ENOENT', 'ENOTDIR']);

/** Why a file that all records share is none that anybody reads, by the code for it. Only the first is one of the system. */
const NOT_A_FILE: Readonly<Record<string, string>> = {
  EISDIR: 'is a folder; replace it with a file',
  LINK: 'is a symbolic link; replace it with a file',
  CAPITALS: 'file name contains capital letters; rename it to lowercase',
};

/** What to say for such a code. None for any other. */
export const whyNoFile = (code: string): string | undefined => NOT_A_FILE[code];

/** Why nobody can read something now, as a code such as `EBUSY`. `ENOENT` is one that is gone. */
export interface NotRead {
  readonly code: string;
}

/** It is in a folder outside of the project that this computer doesn't have. */
export const AWAY = 'AWAY';
/** The drive it is on didn't answer in time, since it sleeps or is gone. What was known of the file still counts. */
export const LATE = 'LATE';
export const isAway = ({ code }: NotRead): boolean => code === AWAY || code === LATE;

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
