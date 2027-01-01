/** The commands that no other way in has: they open one, or install something. */
import type { hereFor } from '#ways/other.ts';
import type { AnyCall } from '#calls/call.ts';
import type { Terminal } from './terminal.ts';
import { extensions } from './extensions.ts';
import { libraries } from './libraries.ts';
import { onboard } from './onboard.ts';
import { serving } from './serving.ts';
import { validate } from './validate.ts';
import { wait } from './wait.ts';

export interface Typed {
  readonly terminal: Terminal;
  readonly finds: Parameters<typeof hereFor>[1];
  /** The folder of the project, for those that are about one. */
  readonly project: string | undefined;
  /** The one that somebody is in. */
  readonly around: string | undefined;
  /** Whether an agent hasn't said who it is. */
  readonly isUnnamed: boolean;
  /** Whom somebody works as, once they have said so. */
  readonly by: string | undefined;
  readonly takes: object;
}
export type Own = { readonly call: AnyCall } & (
  | { readonly does: (typed: Typed) => Promise<string> }
  /** It gets all that somebody typed as it is, except for the project before it, says its answer by itself and gives how that ended. */
  | { readonly passes: (argv: readonly string[], terminal: Terminal) => Promise<number> }
);

const own: Readonly<Record<string, Own>> = {
  onboard,
  ...serving,
  ...extensions,
  ...libraries,
  validate,
  wait,
};
export const ownCalls = Object.fromEntries(Object.entries(own).map(([name, one]) => [name, one.call]));

/** The one somebody typed. */
export const ownNamed = (typed: string): Own | undefined => (Object.hasOwn(own, typed) ? own[typed] : undefined);
