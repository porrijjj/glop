/** Everything that somebody says with one command. */
import { resolve } from 'node:path';
import { worktreeAround } from '#backend/calls/around.ts';
import type { AnyCall } from '#calls/call.ts';
import { checked } from './checked.ts';
import { Mistyped } from './mistyped.ts';
import { commandFor, type Option, optionsOf } from './options.ts';
import { jsonIn, withPaths } from './paths.ts';
import { namedIn, signed } from './signed.ts';
import type { Terminal } from './terminal.ts';
import { linkedIn, takesFrom } from './typed.ts';

const ANY = {
  isFlag: false,
  isMany: false,
  isNumber: false,
  isPath: false,
  isRecord: false,
  isAlsoText: false,
  isJson: false,
  isFromAnywhere: false,
  isNothing: false,
  isAll: false,
  isNeeded: false,
  help: '',
};
/** What every command takes and no call knows of. */
const OWN: readonly Option[] = [
  { ...ANY, field: 'project' },
  { ...ANY, field: 'json', isFlag: true },
];

/** Whoever somebody works as, for a call that has a use for that. A list can have a property `by`, so there only `env` says it. */
function whoIn(shape: AnyCall['takes']['shape'], takes: Parameters<typeof signed>[0], env: Terminal['env']) {
  if ('info' in shape) return signed(takes, env);
  if ('by' in shape) return namedIn(takes, env);
  const { by } = namedIn({}, env);
  return 'me' in shape && by !== undefined ? { me: by } : {};
}

const byIn = ({ by }: Readonly<Record<string, unknown>>) => (typeof by === 'string' ? by : undefined);

/** `folder` is that of the project, when somebody names it. */
export function asked(name: string, call: AnyCall, argv: readonly string[], { folder, env, input }: Terminal) {
  const options = optionsOf(call);
  const typed = <Of>(read: () => Of): Of => {
    try {
      return read();
    } catch (error) {
      throw error instanceof Mistyped ? new Mistyped(`${error.message}. See glopper help ${commandFor(name)}`) : error;
    }
  };
  const { project, json, ...takes } = typed(() =>
    takesFrom({ ...options, named: [...options.named, ...OWN] }, argv, {
      input,
      file: (file) => jsonIn(folder, file),
    }),
  );
  const { shape } = call.takes;
  const who = whoIn(shape, takes, env);
  return {
    folder: typeof project === 'string' ? resolve(folder, project) : undefined,
    /** The ID of the project that the record is in, when they name it by a link. */
    linked: linkedIn(options, takes),
    isJson: json === true,
    /** Whom they work as, also for a call that has no use for that. */
    by: byIn(who) ?? byIn(namedIn({}, env)),
    /** A project has its folder as its ID here. None for what isn't about one. */
    takes: (root: string | undefined) => {
      if (root === undefined) return typed(() => checked(call, { ...takes, ...who }, options));
      const place = { folder, root, worktree: worktreeAround(folder, root) };
      return typed(() => checked(call, { ...withPaths(takes, options, place), project: root, ...who }, options));
    },
  };
}
