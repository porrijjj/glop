/** Where somebody typed a command, and what that can use there. */
import type { extensionsIn } from '#backend/calls/installed.ts';
import type { run } from '#ways/run.ts';
import type { watch } from '#ways/watch.ts';

/** What a command can start beside itself. */
interface Programs {
  /** The folder with the built page. */
  readonly page: string;
  /** Starts a Glopper that answers the page and goes on by itself. */
  readonly start: () => Promise<void>;
  /** Opens an address in the browser somebody uses. Gives whether there was one. */
  readonly browse: (address: string) => Promise<boolean>;
}

/** Where somebody typed it. */
export interface Terminal {
  readonly folder: string;
  readonly home: string;
  /** What this Glopper was made from, once it is installed. */
  readonly commit?: string | undefined;
  readonly env: Readonly<Record<string, string | undefined>>;
  /** Reads the text that comes in. */
  readonly input: () => string;
  /** Says something before there is an answer. */
  readonly tell: (line: string) => void;
  /** Does something once the answer is said, which never happens when this is stopped before that. */
  readonly onceSaid: (work: () => void) => void;
  /** Gets a file from a website, unless it is larger than `most` or takes longer than `patience`. */
  readonly get: (address: string, most: number, patience?: number) => Promise<Buffer>;
  readonly run: typeof run;
  readonly watch: typeof watch;
  /** Says from then on when an update or the uninstaller of Glopper has to wait for this command. */
  readonly untilClosing: () => AbortSignal;
  readonly programs: Programs;
  /** The folder with what Glopper tells somebody new. */
  readonly onboarding: string;
  /** The extensions that come with it. */
  readonly own: ReturnType<typeof extensionsIn>;
}
