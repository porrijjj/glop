/** The command that lists the extensions of this computer, and what libraries have beside them. */
import { z } from 'zod';
import { findExtensions, placesOn, type remove } from '#backend/calls/installed.ts';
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

/** What can be updated, and what libraries list that isn't installed yet. Nothing of it when nobody can reach GitHub. */
async function fromLibraries(terminal: Terminal, installed: readonly Extension[]): Promise<string[]> {
  const outside = outsideOf(terminal);
  const [{ updates, why }, all] = await Promise.all([updatesFor(outside, installed), librariesFor(outside)]);
  const known = new Set([...installed, ...terminal.own].map((one) => one.id));
  const available = all.flatMap((one) => ('why' in one ? [] : one.extensions)).filter((one) => !known.has(one.id));
  const lost = [...why, ...all.flatMap((one) => ('why' in one ? [one.why] : []))];
  return [
    ...updates.map((one) => `${one.name} ${one.version} is available. To update, run glopper install ${one.repo}`),
    ...(available.length > 0 ? ['Available (glopper install URL)'] : []),
    ...available.map(({ id, name, by, about, repo }) => `  ${name} (${id}) by ${by}, ${repo}\n    ${about}`),
    ...[...new Set(lost)].map((one) => `Notice: ${one}`),
  ];
}

const asked = z.strictObject({
  available: z.boolean().optional().describe('Also list updates and extensions available from your libraries'),
});

export const extensionList: Own = {
  call: call({
    kind: 'ask',
    help: 'List installed extensions and built-in extensions',
    takes: asked,
    gives: z.null(),
  }),
  does: async ({ terminal, finds, around: project, takes }) => {
    const { home, own } = terminal;
    const [all, places] = [findExtensions(home)(), placesOn(home)];
    const wrong = wrongAround(home, own, { installed: finds(), project });
    const lines = all.map((one) => listed(one, `from ${places.get(one.id) ?? one.folder}`, wrong(one.id)));
    const ours = own.map((one) => listed(one, '(built-in)', wrong(one.id)));
    const others = asked.parse(takes).available === true ? await fromLibraries(terminal, all) : [];
    return [...(lines.length > 0 ? lines : ['No extensions installed']), ...ours, ...others].join('\n');
  },
};
