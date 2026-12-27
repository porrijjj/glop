/**
 * The commands for what adds to Glopper. Only a terminal has them, so no page or project can ever install something.
 */
import { z } from 'zod';
import { hereWith } from '#backend/calls/around.ts';
import { install } from '#backend/calls/extensions.ts';
import { findExtensions, guide, placesOn, remove, runTool, takeSkill, writeSkills } from '#backend/calls/installed.ts';
import { Refused } from '#backend/calls/refusal.ts';
import { wrongAround } from '#backend/calls/wrong-around.ts';
import { call, worksAs } from '#calls/call.ts';
import type { Own } from './own.ts';

const some = z.string().min(1);
const address = z.strictObject({
  address: some
    .optional()
    .describe(
      'Folder, ZIP file, or repo URL such as https://github.com/OWNER/NAME (add /tree/TAG or /tree/COMMIT for a specific version). Pass an extension ID, or omit to install all extensions this project needs',
    ),
  replace: z
    .boolean()
    .optional()
    .describe(
      'Replace an installed extension (from another source, or an older or same version) for all projects on this computer',
    ),
});
const guided = z.strictObject({
  id: some
    .optional()
    .describe(
      'Extension ID, making or reviewing for assets, or extending to write an extension. Omit for the main guide',
    ),
  by: worksAs,
});
const id = z.strictObject({ id: some.describe('Extension ID (run glopper extensions to list)') });

type Extension = ReturnType<typeof remove>['extension'];
const called = ({ id: own, name, version }: Extension) => (version === undefined ? own : `${name} ${version} (${own})`);
/** What somebody has to correct in it. */
const wrongIn = ({ why, problems }: Extension) => [...(why === undefined ? [] : [why]), ...problems];
/** With what is wrong in it, further in. */
const listed = (one: Extension, whence: string, files: readonly string[] = []) =>
  [`${called(one)} ${whence}`, ...wrongIn(one), ...files].join('\n').replaceAll('\n', '\n  ');

type Installing = Awaited<ReturnType<typeof install>>['installed'][number];
function installedNow({ extension, why, folder, from, isNew }: Installing): string[] {
  const where = folder === undefined ? '' : `. Linked directly from ${folder}; changes there take effect immediately`;
  const needs = `Added ${called(extension)} to this project`;
  return [
    `Installed ${called(extension)}${where}`,
    ...(isNew ? [from === undefined ? `${needs} (no download URL recorded)` : `${needs} from ${from}`] : []),
    ...(why === undefined ? [] : [`Its tools can't run yet. ${why}`]),
    ...wrongIn(extension),
  ];
}

export const extensions: Readonly<Record<string, Own>> = {
  install: {
    call: call({
      kind: 'change',
      help: 'Install an extension on this computer and add it to the current project',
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
      help: 'Uninstall an extension from this computer. Projects that use it keep listing it',
      words: ['id'],
      takes: id,
      gives: z.null(),
    }),
    does: ({ terminal, takes }) => {
      const { extension, kept } = remove(terminal.home, terminal.own, id.parse(takes).id);
      const rest = kept === undefined ? '' : `. ${kept} was not modified`;
      const lines = [`Uninstalled ${called(extension)}${rest}`, ...takeSkill(terminal.home, extension.id)];
      return Promise.resolve(lines.join('\n'));
    },
  },
  guide: {
    call: call({
      kind: 'ask',
      help: 'Read the Glopper guide or an extension guide. Agents start here',
      words: ['id'],
      takes: guided,
      gives: z.null(),
    }),
    does: ({ terminal: { home, guides }, around: project, takes }) => {
      const { id: name, by } = guided.parse(takes);
      return Promise.resolve(guide(home, guides, name, { project, by }));
    },
  },
  tool: {
    call: call({
      kind: 'change',
      help: 'Run a tool in the current folder. Extra arguments are passed to the tool; use glopper hand-in to hand in the output',
      words: ['id', 'args...'],
      takes: z.strictObject({
        id: some.describe('Tool ID (run glopper tools to list)'),
        args: z.array(z.string()).optional().describe('Arguments for the tool. See glopper tools ID or pass --help'),
      }),
      gives: z.null(),
    }),
    passes: (argv, terminal) => runTool(terminal.home, argv, terminal.folder, terminal),
  },
  extensions: {
    call: call({
      kind: 'ask',
      help: 'List installed extensions and built-in extensions',
      takes: z.strictObject({}),
      gives: z.null(),
    }),
    does: ({ terminal, finds, around: project }) => {
      const { home, own } = terminal;
      const [all, places] = [findExtensions(home)(), placesOn(home)];
      const wrong = wrongAround(home, own, { installed: finds(), project });
      const lines = all.map((one) => listed(one, `from ${places.get(one.id) ?? one.folder}`, wrong(one.id)));
      const ours = own.map((one) => listed(one, '(built-in)', wrong(one.id)));
      return Promise.resolve([...(lines.length > 0 ? lines : ['No extensions installed']), ...ours].join('\n'));
    },
  },
};
