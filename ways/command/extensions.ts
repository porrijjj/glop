/** The commands for what adds to glop. Only a terminal has them, so no page or project can ever install something. */
import { z } from 'zod';
import { hereWith } from '#backend/calls/around.ts';
import { install } from '#backend/calls/extensions.ts';
import { findExtensions, guide, placesOn, remove, runTool, takeSkill, writeSkills } from '#backend/calls/installed.ts';
import { Refused } from '#backend/calls/refusal.ts';
import { wrongAround } from '#backend/calls/wrong-around.ts';
import { call } from '#calls/call.ts';
import type { Own } from './own.ts';

const some = z.string().min(1);
const address = z.strictObject({
  address: some
    .optional()
    .describe(
      'A folder, a ZIP, or a repo such as https://github.com/OWNER/NAME (add /tree/TAG or /tree/COMMIT for a specific version). Or pass an extension ID, or nothing to install all extensions this project needs',
    ),
  replace: z
    .boolean()
    .optional()
    .describe(
      'Replace an installed extension (from another place, an older version, or the same one) for all projects on this computer',
    ),
});
const id = z.strictObject({ id: some.describe('Its ID, which glop extensions shows') });

type Extension = ReturnType<typeof remove>['extension'];
const called = ({ id: own, name, version }: Extension) => (version === undefined ? own : `${name} ${version} (${own})`);
/** What somebody has to correct in it. */
const wrongIn = ({ why, problems }: Extension) => [...(why === undefined ? [] : [why]), ...problems];
/** With what is wrong in it, further in. */
const listed = (one: Extension, whence: string, files: readonly string[] = []) =>
  [`${called(one)} ${whence}`, ...wrongIn(one), ...files].join('\n').replaceAll('\n', '\n  ');

type Installing = Awaited<ReturnType<typeof install>>['installed'][number];
function installedNow({ extension, why, folder, from, isNew }: Installing): string[] {
  const where = folder === undefined ? '' : `. It runs directly from ${folder}, so changes there take effect at once`;
  const needs = `This project needs ${called(extension)} from now on`;
  return [
    `${called(extension)} is installed${where}`,
    ...(isNew ? [from === undefined ? `${needs}, and has no address to get it from` : `${needs}, from ${from}`] : []),
    ...(why === undefined ? [] : [`Its tools can't run yet. ${why}`]),
    ...wrongIn(extension),
  ];
}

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
      const here = hereWith(around, finds, terminal.home);
      try {
        const { address: said, replace: replaces = false } = address.parse(takes);
        const { installed, known, missing } = await install(here, around, { said, replaces }, terminal);
        const done = installed.flatMap(installedNow).concat(known.map((one) => `${one} is already installed`));
        if (installed.length > 0) done.push(...writeSkills(terminal.home));
        if (missing.length > 0) throw new Refused([...done, ...missing].join('\n'));
        return done.join('\n');
      } finally {
        here.close();
      }
    },
  },
  uninstall: {
    call: call({
      kind: 'change',
      help: 'Uninstall an extension from this computer. Projects that need it still list it',
      words: ['id'],
      takes: id,
      gives: z.null(),
    }),
    does: ({ terminal, takes }) => {
      const { extension, kept } = remove(terminal.home, terminal.own, id.parse(takes).id);
      const rest = kept === undefined ? '' : `. ${kept} stays as it is`;
      const lines = [`${called(extension)} is no longer installed${rest}`, ...takeSkill(terminal.home, extension.id)];
      return Promise.resolve(lines.join('\n'));
    },
  },
  guide: {
    call: call({
      kind: 'ask',
      help: 'Read how to work with glop, or the guide of an extension. Agents start here',
      words: ['id'],
      takes: z.strictObject({
        id: some
          .optional()
          .describe(
            'An extension ID, making or reviewing for assets, or extending to write an extension. Leave out for the main guide',
          ),
      }),
      gives: z.null(),
    }),
    does: ({ terminal: { home, guides }, takes }) =>
      Promise.resolve(guide(home, guides, 'id' in takes ? String(takes.id) : undefined)),
  },
  tool: {
    call: call({
      kind: 'change',
      help: 'Run a tool in the current folder. Everything after its ID goes to the tool; use glop hand-in to hand in what it made',
      words: ['id', 'args...'],
      takes: z.strictObject({
        id: some.describe('Its ID, which glop tools shows'),
        args: z.array(z.string()).optional().describe('Arguments for the tool. See glop tools ID or pass --help'),
      }),
      gives: z.null(),
    }),
    passes: (argv, terminal) => runTool(terminal.home, argv, terminal.folder, terminal),
  },
  extensions: {
    call: call({
      kind: 'ask',
      help: 'List the extensions on this computer, and those that come with glop',
      takes: z.strictObject({}),
      gives: z.null(),
    }),
    does: ({ terminal, finds, around: project }) => {
      const { home, own } = terminal;
      const [all, places] = [findExtensions(home)(), placesOn(home)];
      const wrong = wrongAround(home, own, { installed: finds(), project });
      const lines = all.map((one) => listed(one, `from ${places.get(one.id) ?? one.folder}`, wrong(one.id)));
      const ours = own.map((one) => listed(one, 'comes with glop', wrong(one.id)));
      return Promise.resolve([...(lines.length > 0 ? lines : ['No extension is installed']), ...ours].join('\n'));
    },
  },
};
