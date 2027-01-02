/** The guides that agents read, which extensions and the project bring. */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { hasFile } from '#backend/files/on-computer.ts';
import { type Brings, type Guide, guidesOf, PROJECT_GUIDES } from '#backend/files/guide.ts';
import { inGuide, withGuides } from '#backend/files/mentions.ts';
import { NotSaved } from '#backend/files/write.ts';
import { isCalled } from '#backend/rules/names.ts';
import { extensionOf, ownId, typedId } from '#backend/rules/whole-ids.ts';

function guideIn(folder: string, place: string): string {
  if (!hasFile(folder, place)) throw new NotSaved(`Guide ${place} not found in ${folder}`);
  return readFileSync(join(folder, place), 'utf8').trim();
}

/**
 * What to type for a guide. For one of the project it is the ID that somebody gave it, unless that means another one
 * `among` all these.
 */
export function typedFor(id?: string, among: readonly Pick<Guide, 'id' | 'name'>[] = []): string {
  if (id === undefined) return 'glopper guide';
  const short = typedId(id);
  const isOther = (one: Pick<Guide, 'id' | 'name'>) =>
    one.id !== id && (ownId(one.id) === short || isCalled(short, one));
  return `glopper guide ${among.some(isOther) ? id : short}`;
}

/** What to type for a guide, and when to read it. */
const lineOf = ({ id, about }: Guide, among: readonly Guide[]) => `- \`${typedFor(id, among)}\`: ${about}`;

/** A line for each of these guides, and `why` nobody can tell what else there is. Nothing when there is none of both. */
export function listOf(
  name: string,
  guides: readonly Guide[],
  among: readonly Guide[],
  why: readonly string[] = [],
): string[] {
  const lines = [...guides.map((one) => lineOf(one, among)), ...why];
  return lines.length > 0 ? [[name, ...lines].join('\n')] : [];
}

/** What is known of the guide with this ID, or why nobody can read it. */
type Read =
  | {
      readonly name: string;
      readonly text: string;
      /** The IDs of what its text leads to. */
      readonly mentions: readonly string[];
      /** Those of them that have their line in the text. */
      readonly told: ReadonlySet<string>;
    }
  | { readonly why: string };

/** An extension, or the project itself. */
export interface Bringing extends Brings {
  /** What people call the extension. */
  readonly name?: string;
  /** The whole path of the folder that its files are in. */
  readonly folder: string;
  /** Reads one of its files, for a project. Gives none when it isn't there. Without this, they are on this computer. */
  readonly textAt?: (file: string) => Promise<string | undefined>;
  /** Why nobody can use what it brings. */
  readonly why: string | undefined;
}

const textOf = ({ folder, textAt }: Bringing, file: string): Promise<string | undefined> =>
  textAt ? textAt(file) : Promise.resolve(hasFile(folder, file) ? guideIn(folder, file) : undefined);

/** Reads one that any of these bring. */
export async function readGuide(all: readonly Bringing[], id: string): Promise<Read> {
  const from = all.find((one) => one.id === extensionOf(id));
  if (!from) return { why: `Extension ${extensionOf(id)} is not installed` };
  const guide = guidesOf(from).find((one) => one.id === id);
  if (!guide) {
    const none = from.id === PROJECT_GUIDES ? `This project has no guide ${ownId(id)}` : undefined;
    return { why: from.why ?? none ?? `Extension ${from.name ?? from.id} has no such guide` };
  }
  const { name, file } = guide;
  const text = await textOf(from, file);
  if (text === undefined) return { why: `Its file ${file} is missing in ${from.folder}` };
  const guides = all.flatMap(guidesOf);
  const told = new Set<string>();
  const shown = withGuides(text.trim(), guide, guides, (one) => {
    told.add(one.id);
    return lineOf(one, guides);
  });
  return {
    name,
    text: `${shown}\n\nReferenced files are in ${dirname(join(from.folder, file))}`,
    mentions: inGuide(text, guide, guides),
    told,
  };
}
