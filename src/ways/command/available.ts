/** What libraries have list: the extensions in them, and what can be updated. */
import type { remove } from '#backend/calls/taking-out.ts';
import { librariesFor } from '#backend/calls/libraries.ts';
import { updatesFor } from '#backend/calls/updates.ts';
import { outsideOf } from './libraries.ts';
import type { Terminal } from './terminal.ts';

type Extension = Awaited<ReturnType<typeof remove>>['extension'];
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
export async function fromLibraries(terminal: Terminal, installed: readonly Extension[]): Promise<string[]> {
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
