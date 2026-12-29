/** The guides that agents read: those about Glopper itself, and those that extensions bring. */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { hasFile } from '#backend/files/file-at.ts';
import { type Guide, guidesOf } from '#backend/files/guide.ts';
import { NotSaved } from '#backend/files/write.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';

/** Those that Glopper brings, which people read by these names. */
const OWN: ReadonlySet<string> = new Set(['start', 'making', 'reviewing', 'extending']);

function guideIn(folder: string, place: string): string {
  if (!hasFile(folder, place)) throw new NotSaved(`Guide ${place} not found in ${folder}`);
  return readFileSync(join(folder, place), 'utf8').trim();
}

/** What to type for a guide. */
export const typedFor = (id?: string): string => ['glopper guide', ...(id === undefined ? [] : [id])].join(' ');

/** One that Glopper brings, which are all in `folder`. None when nothing of Glopper is called like that. */
export const ownGuide = (folder: string, name: string): string | undefined =>
  OWN.has(name) ? guideIn(folder, `${name}.md`) : undefined;

/** Where to start, with a line for each of these other guides, or `why` nobody can tell which there are. */
export function firstGuide(folder: string, others: readonly Guide[], why?: string): string {
  const lines = why === undefined ? others.map(({ id, about }) => `- \`${typedFor(id)}\`: ${about}`) : [why];
  return [guideIn(folder, 'start.md'), ...(lines.length > 0 ? [['Extension guides', ...lines].join('\n')] : [])].join(
    '\n\n',
  );
}

/** What is known of the guide with this ID, or why nobody can read it. */
type Read = { readonly name: string; readonly text: string } | { readonly why: string };

/** Reads one that an extension brings. */
export function readGuide(all: readonly InstalledExtension[], id: string): Read {
  const extension = all.find((one) => one.id === extensionOf(id));
  if (!extension) return { why: `Extension ${extensionOf(id)} is not installed` };
  const guide = guidesOf(extension).find((one) => one.id === id);
  if (!guide) return { why: extension.why ?? `Extension ${extension.name} has no such guide` };
  const { name, file } = guide;
  if (!hasFile(extension.folder, file)) return { why: `Its file ${file} is missing in ${extension.folder}` };
  const text = guideIn(extension.folder, file);
  return { name, text: `${text}\n\nReferenced files are in ${dirname(join(extension.folder, file))}` };
}
