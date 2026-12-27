/** The commands for libraries. Only a terminal has them, since whoever adds one trusts everything it lists. */
import { z } from 'zod';
import { addLibrary, librariesFor, Outside, removeLibrary } from '#backend/calls/libraries.ts';
import { call } from '#calls/call.ts';
import type { Own } from './own.ts';
import type { Terminal } from './terminal.ts';

const address = z.strictObject({
  address: z.string().min(1).describe('Repo URL such as https://github.com/OWNER/NAME'),
});

const count = (all: readonly unknown[]) => `${all.length} ${all.length === 1 ? 'extension' : 'extensions'}`;

type Known = Awaited<ReturnType<typeof librariesFor>>[number];
const line = (one: Known) =>
  'why' in one ? `${one.address}\n  ${one.why}` : `${one.name} (${one.address}): ${count(one.extensions)}`;

export const outsideOf = (terminal: Terminal) => ({ home: terminal.home, outside: new Outside(terminal) });

export const libraries: Readonly<Record<string, Own>> = {
  libraries: {
    call: call({
      kind: 'ask',
      help: 'List the libraries that extensions can be installed from in the app',
      takes: z.strictObject({}),
      gives: z.null(),
    }),
    does: async ({ terminal }) => (await librariesFor(outsideOf(terminal))).map(line).join('\n'),
  },
  'add-library': {
    call: call({
      kind: 'change',
      help: 'Add a library, so its extensions can be installed in the app. Only add one from people you trust',
      words: ['address'],
      takes: address,
      gives: z.null(),
    }),
    does: async ({ terminal, takes }) => {
      const { library, isNew } = await addLibrary(outsideOf(terminal), address.parse(takes).address);
      return `${isNew ? 'Added' : 'Already have'} ${library.name}: ${count(library.extensions)}`;
    },
  },
  'remove-library': {
    call: call({
      kind: 'change',
      help: 'Remove a library. Extensions installed from it stay installed',
      words: ['address'],
      takes: address,
      gives: z.null(),
    }),
    does: ({ terminal, takes }) =>
      Promise.try(() => `Removed ${removeLibrary(terminal.home, address.parse(takes).address)}`),
  },
};
