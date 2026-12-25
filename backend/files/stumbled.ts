/** Says that the code of an extension stumbled over a file. Whoever types a command gets one sentence, and only the server has a log for the rest. */
import type { FileType } from './file-type.ts';

let hasLog = false;

/** From now on this program is the server. */
export const keepLog = (): void => {
  hasLog = true;
};

/** For what a command doesn't say, or says elsewhere. */
export const toLog = (file: string, error: unknown): void => {
  if (hasLog) console.error(file, error);
};

/** `why` is what its code threw, or a sentence about it. */
export function stumbled({ extension }: FileType, file: string, why: unknown): void {
  const reason = (why instanceof Error ? why.message : String(why)).replaceAll(/\s+/gu, ' ');
  console.error(`The extension ${extension} could not read ${file}: ${reason}`);
  toLog(file, why);
}
