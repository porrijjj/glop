/** Hears from the system when something in a project changed, so that nobody has to look at all of its files again and again. */
import { promises, statSync, watch } from 'node:fs';
import { extname, isAbsolute, join } from 'node:path';
import { SKIP } from '#backend/files/look.ts';
import { HOME, isIn, TOOL_FILES } from '#backend/files/places.ts';
import { asked } from '#backend/files/shut.ts';
import type { Listener, Listening } from '#backend/storage/storage.ts';
import { openAll } from './calm.ts';
import { canSign, isSign, leaveSign, newSign } from './sign.ts';

/** The system names something within a few milliseconds. After this long it doesn't, or too much else comes first. */
const PATIENCE = 500;

/** `name` is a path in the project, the way the system writes it. */
function isOthers(name: string): boolean {
  const names = name.split(/[\\/]/u);
  const place = names.join('/');
  return (!isIn(place, HOME) || isIn(place, TOOL_FILES)) && names.some((one) => SKIP.has(one));
}

/** Only a folder that is gone goes by its full path, and whoever listens has to hear that, wherever it was. */
const isIgnored = (name: string): boolean => !isAbsolute(name) && isOthers(name) && !isSign(name.replaceAll('\\', '/'));

/** The same as long as nobody puts another folder in its place. */
const identity = ({ dev, ino }: { readonly dev: bigint; readonly ino: bigint }) => `${dev} ${ino}`;

export class Messages implements Listening {
  readonly #close: () => void;
  readonly #folder: string;
  readonly #identity: string;
  /** The signs that somebody waits for. */
  readonly #signs = new Map<string, (isNamed: boolean) => void>();
  /** Whether a sign tells anything here. One that failed can work the next time, such as after a full disk. */
  #canSign = false;
  #isOver = false;
  #isClosed = false;

  /** Fails where the system can't tell. */
  constructor(folder: string, { onNews, onLost, onOver }: Listener) {
    this.#folder = folder;
    this.#identity = identity(statSync(folder, { bigint: true }));
    // Without a name, there were too many to say what each was about
    const all = watch(folder, { recursive: true, persistent: false, ignore: isIgnored }, (what, name) => {
      const sign = name?.replaceAll('\\', '/') ?? '';
      if (isSign(sign)) {
        this.#signs.get(sign)?.(true);
        return;
      }
      if (name === null || name === '') onLost();
      // The folder is gone. Windows would say so without end
      else if (isAbsolute(name)) {
        onLost();
        all.close();
      } else if (what === 'rename' || !this.#isFolder(name)) onNews(name.replaceAll('\\', '/'), what === 'rename');
    });
    const over = () => {
      if (this.#isClosed) return;
      this.#isOver = true;
      onOver();
    };
    all.on('error', over).on('close', over);
    this.#close = () => {
      all.close();
    };
  }

  /**
   * That a folder changed says nothing, since whatever is new in it has a name of its own. The system says it for thousands of
   * them after Git brought changes, once somebody looks there. One with a dot in its name is only told like a file.
   */
  readonly #isFolder = (name: string): boolean => {
    const now = extname(name) === '' ? asked(() => statSync(join(this.#folder, name))) : undefined;
    return typeof now === 'object' && now.isDirectory();
  };

  /** One that is gone counts as another one too. */
  isElsewhere = async (): Promise<boolean> => {
    const now = await promises.stat(this.#folder, { bigint: true }).catch(() => null);
    return now === null || identity(now) !== this.#identity;
  };

  /** A sign can only be late, such as when this thread was busy, so it leaves another one before it says no. */
  isUpToDate = async (): Promise<boolean> => {
    this.#canSign ||= canSign(this.#folder);
    if (!this.#canSign) return false;
    try {
      return (await this.#isNamed()) || (await this.#isNamed());
    } catch {
      return false; // such as on a full disk
    }
  };

  /** Whether the system names a new sign in time. */
  async #isNamed(): Promise<boolean> {
    if (this.#isOver || this.#isClosed) return false;
    const { promise, resolve } = Promise.withResolvers<boolean>();
    const sign = newSign();
    const end = setTimeout(resolve, PATIENCE, false);
    this.#signs.set(sign, resolve);
    try {
      leaveSign(this.#folder, sign);
      return await promise;
    } finally {
      clearTimeout(end);
      this.#signs.delete(sign);
    }
  }

  close = (): void => {
    this.#isClosed = true;
    this.#close();
  };
}

export async function listening(root: string, listener: Listener): Promise<Listening> {
  if (process.platform === 'win32') await openAll(root);
  return new Messages(root, listener);
}
