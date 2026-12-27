/** The command that lists the extensions of this computer, and what libraries have list. */
import { z } from 'zod';
import { findExtensions, placesOn, type remove, usedIn } from '#backend/calls/installed.ts';
import { librariesFor } from '#backend/calls/libraries.ts';
import { updatesFor } from '#backend/calls/updates.ts';
import { wrongAround } from '#backend/calls/wrong-around.ts';
import { call } from '#calls/call.ts';
import { outsideOf } from './libraries.ts';
import type { Own } from './own.ts';
import type { Terminal } from './terminal.ts';

type Extension = ReturnType<typeof remove>['extension'];
export const called = ({ id: own, name, version }: Extension) =>
  version === undefined ? own : `${name} ${version} (${own})`;
/** What somebody has to correct in it. */
export const wrongIn = ({ why, problems }: Extension) => [...(why === undefined ? [] : [why]), ...problems];
/** With what is wrong in it, further in. */
const listed = (one: Extension, whence: string, files: readonly string[] = []) =>
  [`${called(one)} ${whence}`, ...wrongIn(one), ...files].join('\n').replaceAll('\n', '\n  ');

type Library = Awaited<ReturnType<typeof librariesFor>>[number];

/** What one library lists, or why nobody can tell. */
function libraryLines(library: Library, known: ReadonlySet<string>): string[] {
  if ('why' in library) return [`Library: ${library.address}`, `  ${library.why}`];
  const { name: title, address, extensions } = library;
  const rows = extensions.flatMap(({ id, name, by, about, repo }) => [
    `  ${name} (${id}) by ${by}, ${repo}${known.has(id) ? ', installed' : ''}`,
    `    ${about}`,
  ]);
  return [`Library: ${title} (${address})`, ...(rows.length > 0 ? rows : ['  This library has no extensions yet'])];
}

/** What can be updated, and what each library lists. Why nobody can reach any of them is said once. */
async function fromLibraries(terminal: Terminal, installed: readonly Extension[]): Promise<string[]> {
  const outside = outsideOf(terminal);
  const [{ updates, why }, all] = await Promise.all([updatesFor(outside, installed), librariesFor(outside)]);
  const known = new Set([...installed, ...terminal.own].map((one) => one.id));
  const reasons = new Set(all.map((one) => ('why' in one ? one.why : undefined)));
  const [same] = reasons.size === 1 ? reasons : [];
  const lost = new Set([...why, ...(same === undefined ? [] : [same])]);
  const isNew = all.some((one) => !('why' in one) && one.extensions.some(({ id }) => !known.has(id)));
  return [
    ...updates.map((one) => `${one.name} ${one.version} is available. To update, run glopper install ${one.repo}`),
    ...(same === undefined ? all.flatMap((one) => libraryLines(one, known)) : []),
    ...(isNew ? ['To install one, run glopper install URL'] : []),
    ...Array.from(lost, (one) => `Notice: ${one}`),
  ];
}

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
  does: async ({ terminal, finds, around: project, takes }) => {
    const { home, own } = terminal;
    const [all, places] = [findExtensions(home)(), placesOn(home)];
    const wrong = wrongAround(home, own, { installed: finds(), project });
    const used = new Set(project === undefined ? [] : usedIn(project));
    const whence = ({ id, folder }: Extension) =>
      `from ${places.get(id) ?? folder}${used.has(id) ? ', in this project' : ''}`;
    const lines = all
      .toSorted((a, b) => Number(used.has(b.id)) - Number(used.has(a.id)) || a.name.localeCompare(b.name))
      .map((one) => listed(one, whence(one), wrong(one.id)));
    const ours = own.map((one) => listed(one, '(built-in)', wrong(one.id)));
    const others = asked.parse(takes).available === true ? await fromLibraries(terminal, all) : [];
    return [...(lines.length > 0 ? lines : ['No extensions installed']), ...ours, ...others].join('\n');
  },
};
