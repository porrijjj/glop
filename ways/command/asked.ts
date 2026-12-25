/** Everything that somebody says with one command. */
import { resolve } from 'node:path';
import { worktreeAround } from '#backend/calls/around.ts';
import type { AnyCall } from '#calls/call.ts';
import { checked } from './checked.ts';
import { Mistyped } from './mistyped.ts';
import { commandFor, type Option, optionsOf } from './options.ts';
import { withPaths } from './paths.ts';
import { signed } from './signed.ts';
import type { run } from '#ways/run.ts';
import { takesFrom } from './typed.ts';

/** What a command can start beside itself. */
interface Programs {
  /** The folder with the built page. */
  readonly page: string;
  /** Starts a glop that answers the page and goes on by itself. */
  readonly start: () => void;
  /** Opens an address in the browser somebody uses. Gives whether there was one. */
  readonly browse: (address: string) => Promise<boolean>;
}

/** Where somebody typed it. */
export interface Terminal {
  readonly folder: string;
  readonly home: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  /** Reads the text that comes in. */
  readonly input: () => string;
  /** Says something before there is an answer. */
  readonly tell: (line: string) => void;
  /** Gets a file from a website, unless it is larger than `most`. */
  readonly get: (address: string, most: number) => Promise<Buffer>;
  readonly run: typeof run;
  readonly programs: Programs;
  /** The folder of the guides that glop brings. */
  readonly guides: string;
}

const ANY = {
  isFlag: false,
  isMany: false,
  isNumber: false,
  isPath: false,
  isAlsoText: false,
  isJson: false,
  isFromAnywhere: false,
  isNothing: false,
  isNeeded: false,
  help: '',
};
/** What every command takes and no call knows of. */
const OWN: readonly Option[] = [
  { ...ANY, field: 'project' },
  { ...ANY, field: 'json', isFlag: true },
];

/** `folder` is that of the project, when somebody names it. */
export function asked(name: string, call: AnyCall, argv: readonly string[], { folder, env, input }: Terminal) {
  const options = optionsOf(call);
  const typed = <Of>(read: () => Of): Of => {
    try {
      return read();
    } catch (error) {
      throw error instanceof Mistyped ? new Mistyped(`${error.message}. See glop help ${commandFor(name)}`) : error;
    }
  };
  const { project, json, ...takes } = typed(() =>
    takesFrom({ ...options, named: [...options.named, ...OWN] }, argv, input),
  );
  const who = 'by' in call.takes.shape ? signed(takes, env) : {};
  return {
    folder: typeof project === 'string' ? resolve(folder, project) : undefined,
    isJson: json === true,
    /** A project has its folder as its ID here. None for what isn't about one. */
    takes: (root: string | undefined) => {
      if (root === undefined) return typed(() => checked(call, { ...takes, ...who }, options));
      const place = { folder, root, worktree: worktreeAround(folder, root) };
      return typed(() => checked(call, { ...withPaths(takes, options, place), project: root, ...who }, options));
    },
  };
}
