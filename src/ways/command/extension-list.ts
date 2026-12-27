/** The command that lists the extensions of this computer, and those that the project is missing. */
import { z } from 'zod';
import { hereWith } from '#backend/calls/around.ts';
import { findExtensions, placesOn, type remove, usedIn } from '#backend/calls/installed.ts';
import { extensionsFor } from '#backend/calls/missing.ts';
import { refusalIn } from '#backend/calls/refusal.ts';
import { wrongAround } from '#backend/calls/wrong-around.ts';
import { call } from '#calls/call.ts';
import { fromLibraries } from './available.ts';
import type { Own, Typed } from './own.ts';

type Extension = ReturnType<typeof remove>['extension'];
export const called = ({ id: own, name, version }: Extension) =>
  version === undefined ? own : `${name} ${version} (${own})`;
/** What somebody has to correct in it. */
export const wrongIn = ({ why, problems }: Extension) => [...(why === undefined ? [] : [why]), ...problems];
/** With what is wrong in it, further in. */
const listed = (one: Extension, whence: string, files: readonly string[] = []) =>
  [`${called(one)} ${whence}`, ...wrongIn(one), ...files].join('\n').replaceAll('\n', '\n  ');

type Missing = Awaited<ReturnType<typeof extensionsFor>>['missing'];

/** What the project is missing. One that nobody can read hides nothing else. */
async function missingFrom({ around, finds, terminal }: Typed): Promise<{ missing: Missing; lost: string[] }> {
  if (around === undefined) return { missing: [], lost: [] };
  const here = hereWith(around, finds, terminal.home);
  try {
    return { missing: (await extensionsFor(here, around)).missing, lost: [] };
  } catch (error) {
    const why = refusalIn(error);
    if (why === undefined) throw error;
    return { missing: [], lost: [`Notice: ${why}`] };
  } finally {
    here.close();
  }
}

const usedBy = ({ usedBy: names }: Missing[number]) => (names === undefined ? '' : `, used by ${names}`);

const asked = z.strictObject({
  available: z.boolean().optional().describe('Also list updates and extensions available from your libraries'),
});

export const extensionList: Own = {
  call: call({
    kind: 'ask',
    help: 'List installed and built-in extensions',
    takes: asked,
    gives: z.null(),
  }),
  does: async (typed) => {
    const { terminal, finds, around: project, takes } = typed;
    const { home, own } = terminal;
    const [all, places] = [findExtensions(home)(), placesOn(home)];
    const wrong = wrongAround(home, own, { installed: finds(), project });
    const { missing, lost } = await missingFrom(typed);
    const used = new Set(project === undefined ? [] : usedIn(project));
    const rowOf = (one: Extension) => {
      const from = `from ${places.get(one.id) ?? one.folder}`;
      const lacking = missing.find(({ id }) => id === one.id);
      if (lacking) return `Missing: ${listed(one, `${from}${usedBy(lacking)}`, [lacking.fix, ...wrong(one.id)])}`;
      return listed(one, `${from}${used.has(one.id) ? ', in this project' : ''}`, wrong(one.id));
    };
    const rank = ({ id }: Extension) => (missing.some((one) => one.id === id) ? 0 : used.has(id) ? 1 : 2);
    const lines = all.toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).map(rowOf);
    const ours = own.map((one) => listed(one, '(built-in)', wrong(one.id)));
    const others = asked.parse(takes).available === true ? await fromLibraries(terminal, all) : [];
    return [
      ...missing.flatMap((one) => (one.found ? [] : [`Missing: ${one.id}${usedBy(one)}`, `  ${one.fix}`])),
      ...(lines.length > 0 ? lines : ['No extensions installed']),
      ...ours,
      ...others,
      ...lost,
    ].join('\n');
  },
};
