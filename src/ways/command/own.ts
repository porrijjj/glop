/** The commands that no other way in has: they open one, or install something. */
import { z } from 'zod';
import type { hereFor } from '#ways/other.ts';
import { type AnyCall, call, inProject } from '#calls/call.ts';
import { keepServing } from '#ways/keep-serving.ts';
import { addressFor } from '#ways/open.ts';
import { builtPage } from '#ways/page.ts';
import type { Terminal } from './terminal.ts';
import { extensions } from './extensions.ts';
import { libraries } from './libraries.ts';
import { validate } from './validate.ts';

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

const open = call({
  kind: 'ask',
  help: "Open this project's dashboard in your browser",
  takes: z.strictObject({
    ...inProject,
    address: z.boolean().optional().describe('Print the one-time URL instead of opening a browser'),
  }),
  gives: z.null(),
});
const serve = call({
  kind: 'ask',
  help: 'Serve the dashboard until inactive for 10 minutes. Started automatically by glopper open',
  takes: z.strictObject({}),
  gives: z.null(),
});

const own: Readonly<Record<string, Own>> = {
  open: {
    call: open,
    does: async ({ terminal: { home, programs }, project = '', takes }) => {
      const address = await addressFor(home, { folder: project }, programs.start);
      if ('address' in takes && takes.address === true) return address;
      return (await programs.browse(address)) ? 'Opened the dashboard in your browser' : `Open ${address}`;
    },
  },
  serve: {
    call: serve,
    does: async ({ terminal: { home, programs }, finds }) => {
      const glopper = await keepServing({ home, finds, page: builtPage(programs.page) });
      if (!glopper) return 'Glopper is already serving the dashboard';
      await glopper.over;
      return 'Stopped serving the dashboard after inactivity';
    },
  },
  ...extensions,
  ...libraries,
  validate,
};
export const ownCalls = Object.fromEntries(Object.entries(own).map(([name, one]) => [name, one.call]));

/** The one somebody typed. */
export const ownNamed = (typed: string): Own | undefined => (Object.hasOwn(own, typed) ? own[typed] : undefined);
