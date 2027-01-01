/**
 * The commands for what adds to Glopper. A terminal can name any address or folder. The page can only install what a library lists that somebody trusts, and a project never installs anything.
 */
import { z } from 'zod';
import { needed } from '#backend/calls/around.ts';
import { hereFor } from '#ways/other.ts';
import { install } from '#backend/calls/extensions.ts';
import { guide, hasOnboarding, runTool, takeSkills, writeSkills } from '#backend/calls/installed.ts';
import { Refused } from '#backend/calls/refusal.ts';
import { leave, remove } from '#backend/calls/taking-out.ts';
import { call, worksAs } from '#calls/call.ts';
import { called, extensionList, wrongIn } from './extension-list.ts';
import type { Own, Typed } from './own.ts';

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
    .describe('Guide ID or name. Omit for your instructions, your guides, and the guides for everyone'),
  by: worksAs,
});
const uninstalling = z.strictObject({
  id: some.describe('Extension ID (run glopper extensions to list)'),
  fromProject: z
    .boolean()
    .optional()
    .describe('Remove the extension only from the current project, keeping it installed on this computer'),
});

type Installing = Awaited<ReturnType<typeof install>>['installed'][number];
function installedNow({ extension, why, folder, from, isNew }: Installing): string[] {
  const where = folder === undefined ? '' : `. Linked directly from ${folder}; changes there take effect immediately`;
  const needs = `Added ${called(extension)} to this project`;
  return [
    `Installed ${called(extension)}${where}`,
    ...(isNew ? [from === undefined ? `${needs} (no download URL recorded)` : `${needs} from ${from}`] : []),
    ...(why === undefined ? [] : [`Tools unavailable: ${why}`]),
    ...wrongIn(extension),
  ];
}

/** Only the project does without it. */
async function leaving({ terminal, finds, around }: Typed, extension: string): Promise<string> {
  const project = needed(around);
  const here = hereFor(project, finds, terminal);
  try {
    await leave(here, project, extension);
    return `Removed ${extension} from this project. It remains installed on this computer`;
  } finally {
    here.close();
  }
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
      const here = hereFor(around, finds, terminal);
      try {
        const { address: said, replace: replaces = false } = address.parse(takes);
        const { installed, known, missing } = await install(here, around, { said, replaces }, terminal);
        const done = installed.flatMap(installedNow).concat(known.map((one) => `${one} is already installed`));
        if (installed.length > 0) done.push(...writeSkills(terminal.home));
        if (around !== undefined && installed.some(({ extension: { folder } }) => hasOnboarding(folder)))
          done.push(`Run glopper onboard to see what ${installed.length > 1 ? 'they add' : 'it adds'}`);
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
      takes: uninstalling,
      gives: z.null(),
    }),
    does: async (typed) => {
      const { terminal, takes } = typed;
      const { id, fromProject = false } = uninstalling.parse(takes);
      if (fromProject) return leaving(typed, id);
      const { extension, kept } = await remove(terminal.home, terminal.own, id);
      const rest = kept === undefined ? '' : `. ${kept} was not modified`;
      const lines = [`Uninstalled ${called(extension)}${rest}`, ...takeSkills(terminal.home)];
      return lines.join('\n');
    },
  },
  guide: {
    call: call({
      kind: 'ask',
      help: 'Read your instructions and guides, or a specific project or extension guide',
      words: ['id'],
      takes: guided,
      gives: z.null(),
    }),
    does: ({ terminal: { home, own }, around: project, takes }) => {
      const { id: name, by } = guided.parse(takes);
      return guide(home, own, name, { project, by });
    },
  },
  tool: {
    call: call({
      kind: 'change',
      help: 'Run a tool in the current folder, or in another project with --project FOLDER before ID. Everything after ID goes to the tool; use glopper attach to attach the output',
      words: ['id', 'args...'],
      takes: z.strictObject({
        id: some.describe('Tool ID (run glopper tools to list)'),
        args: z.array(z.string()).optional().describe('Arguments for the tool. See glopper tools ID or pass --help'),
      }),
      gives: z.null(),
    }),
    passes: (argv, terminal) => runTool(terminal.home, argv, terminal.folder, terminal),
  },
  extensions: extensionList,
};
