/** The commands for what adds to glop. Only a terminal has them, so no page or project can ever install something. */
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { hereWith } from '#backend/calls/around.ts';
import { findExtensions, install, remove } from '#backend/calls/extensions.ts';
import { Refused } from '#backend/calls/refusal.ts';
import { call } from '#calls/call.ts';
import type { Own } from './own.ts';

const address = z.strictObject({ address: z.string().min(1).describe('The folder with its extension.json') });
const id = z.strictObject({ id: z.string().min(1).describe('Its ID, which glop extensions shows') });

type Extension = ReturnType<typeof remove>;
const called = ({ id: own, name, version }: Extension) => (version === undefined ? own : `${name} ${version} (${own})`);
/** What somebody has to correct in it. */
const wrongIn = ({ why, problems }: Extension) => [...(why === undefined ? [] : [why]), ...problems];

export const extensions: Readonly<Record<string, Own>> = {
  install: {
    call: call({
      kind: 'change',
      help: 'Install an extension on this computer, and add it to the project you are in',
      words: ['address'],
      takes: address,
      gives: z.null(),
    }),
    does: async ({ terminal, finds, around, takes }) => {
      const folder = resolve(terminal.folder, address.parse(takes).address);
      if (statSync(folder, { throwIfNoEntry: false })?.isDirectory() !== true)
        throw new Refused(`There is no folder ${folder}`);
      const here = hereWith(around, finds, terminal.home);
      try {
        const { extension, isNew } = await install(here, around, folder);
        return [
          `${called(extension)} is installed. It is used from ${extension.folder}, so what you change there counts at once`,
          ...(isNew ? ['This project needs it from now on'] : []),
          ...wrongIn(extension),
        ].join('\n');
      } finally {
        here.close();
      }
    },
  },
  uninstall: {
    call: call({
      kind: 'change',
      help: 'Take an extension off this computer. Projects that need it go on needing it',
      words: ['id'],
      takes: id,
      gives: z.null(),
    }),
    does: ({ terminal, takes }) => {
      const extension = remove(terminal.home, id.parse(takes).id);
      return Promise.resolve(`${called(extension)} isn't installed any more. ${extension.folder} stays as it is`);
    },
  },
  extensions: {
    call: call({
      kind: 'ask',
      help: 'List the extensions on this computer',
      takes: z.strictObject({}),
      gives: z.null(),
    }),
    does: ({ terminal }) => {
      const all = findExtensions(terminal.home)();
      const lines = all.flatMap((one) =>
        [`${called(one)} from ${one.folder}`].concat(wrongIn(one).map((why) => `  ${why.replaceAll('\n', '\n  ')}`)),
      );
      return Promise.resolve(lines.length > 0 ? lines.join('\n') : 'No extension is installed');
    },
  },
};
