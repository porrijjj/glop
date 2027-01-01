/** The command that lists the extensions of this computer, and those that the project is missing. */
import { z } from 'zod';
import { choose } from '#backend/calls/changes/choose.ts';
import { placesOn, usedIn } from '#backend/calls/installed.ts';
import type { remove } from '#backend/calls/taking-out.ts';
import { wrongAround } from '#backend/calls/wrong-around.ts';
import { call } from '#calls/call.ts';
import { fromLibraries } from './available.ts';
import { detailsOf } from './extension-details.ts';
import { missingFrom, usedBy } from './missing.ts';
import type { Own } from './own.ts';

type Extension = Awaited<ReturnType<typeof remove>>['extension'];
export const called = ({ id: own, name, version }: Extension) =>
  version === undefined ? own : `${name} ${version} (${own})`;
/** What somebody has to correct in it. */
export const wrongIn = ({ why, problems }: Extension) => [...(why === undefined ? [] : [why]), ...problems];
/** With what is wrong in it, further in. */
const listed = (one: Extension, whence: string, files: readonly string[] = []) =>
  [`${called(one)} ${whence}`, ...wrongIn(one), ...files].join('\n').replaceAll('\n', '\n  ');

/** What it says in the list, and the rest about it. */
const rowWith = (one: Extension, text: string) => ({ id: one.id, name: one.name, text, more: detailsOf(one) });

const asked = z.strictObject({
  name: z.string().min(1).optional().describe('Extension ID or name'),
  available: z.boolean().optional().describe('Also list updates and extensions available from your libraries'),
});

export const extensionList: Own = {
  call: call({
    kind: 'ask',
    help: 'List installed and built-in extensions, or show what one adds',
    words: ['name'],
    takes: asked,
    gives: z.null(),
  }),
  does: async (typed) => {
    const { terminal, finds, around: project, takes } = typed;
    const { home, own } = terminal;
    const places = placesOn(home);
    const installed = finds();
    const isOwn = ({ folder }: Extension) => own.some((one) => one.folder === folder);
    const all = installed.extensions.filter((one) => !isOwn(one));
    const wrong = await wrongAround(home, own, { installed, project });
    const { missing, lost } = await missingFrom(typed);
    const used = new Set(project === undefined ? [] : await usedIn(project));
    const rowOf = (one: Extension) => {
      const from = isOwn(one) ? '(built-in)' : `from ${places.get(one.id) ?? one.folder}`;
      const lacking = missing.find(({ id }) => id === one.id);
      if (lacking) return `Missing: ${listed(one, `${from}${usedBy(lacking)}`, [lacking.fix, ...wrong(one.id)])}`;
      return listed(one, `${from}${used.has(one.id) ? ', in this project' : ''}`, wrong(one.id));
    };
    const rank = ({ id }: Extension) => (missing.some((one) => one.id === id) ? 0 : used.has(id) ? 1 : 2);
    const inOrder = (some: readonly Extension[]) =>
      some.toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).map((one) => rowWith(one, rowOf(one)));
    const lines = inOrder(all);
    const ours = inOrder(installed.extensions.filter(isOwn));
    const gone = missing
      .filter(({ found }) => !found)
      .map((one) => ({ id: one.id, name: one.id, text: `Missing: ${one.id}${usedBy(one)}\n  ${one.fix}`, more: [] }));
    const { name, available = false } = asked.parse(takes);
    if (name !== undefined) {
      const { text, more } = choose([...gone, ...lines, ...ours], name, 'an extension');
      return [text, ...more, ...lost].join('\n');
    }
    return [
      ...gone.map(({ text }) => text),
      ...(lines.length > 0 ? lines.map(({ text }) => text) : ['No extensions installed']),
      ...ours.map(({ text }) => text),
      ...(available ? await fromLibraries(terminal, all) : []),
      ...lost,
    ].join('\n');
  },
};
