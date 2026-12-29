/** What `glopper guide` gives: what to follow, and how to work with Glopper and its extensions. */
import { firstGuide, ownGuide, readGuide, typedFor } from '#backend/extensions/guides.ts';
import { findExtensions, triedExtensions } from '#backend/extensions/installed.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { guidesOf } from '#backend/files/guide.ts';
import { extensionsIn } from '#backend/files/in-any.ts';
import { extensionOf, isWhole } from '#backend/rules/whole-ids.ts';
import { firstFor } from './agent.ts';
import { choose } from './changes/choose.ts';
import { Refused } from './refusal.ts';

/** Between two texts, since each has headings of its own. */
const LINE = '---';
/** How far the guides of an agent reach. */
const BELOW =
  'Your guides follow. Where they differ from your instructions on how to work, your instructions win. Neither replaces required validations or decides who may review.';

/** One of an extension by its ID or its name. */
function called(all: readonly InstalledExtension[], name: string): string {
  const id = isWhole(name) ? name : choose(all.flatMap(guidesOf), name, 'a guide').id;
  const read = readGuide(all, id);
  if ('why' in read) throw new Refused(`Cannot read guide ${id}. ${read.why}`);
  return read.text;
}

/** All that an agent works by in a project that uses these extensions. One that is missing stops none of the others. */
function ownOf(all: readonly InstalledExtension[], ids: readonly string[], uses: ReadonlySet<string>): string[] {
  const texts = ids.map((id) => {
    const from = extensionOf(id);
    const read = uses.has(from) ? readGuide(all, id) : { why: `Extension ${from} is not in this project` };
    if ('why' in read) return `Notice: Cannot read your guide ${id}. ${read.why}`;
    return `Your guide ${read.name} (\`${typedFor(id)}\`):\n\n${read.text}`;
  });
  return texts.length === 0 ? [] : [BELOW, ...texts.flatMap((text) => [LINE, text])];
}

/** These texts and a line, or nothing at all. */
const after = (...texts: readonly string[]) => (texts.length > 0 ? [...texts, LINE] : []);

interface Reader {
  /** The folder of the project they are in. */
  readonly project: string | undefined;
  /** Whom they work as. */
  readonly by: string | undefined;
}

/**
 * What an agent has to read, after what it should follow. With a name it is that guide. Without one it is every guide of
 * its own, and where to start with a line for each other guide of the project. Those of Glopper itself are in `folder`.
 */
export function guide(home: string, folder: string, name: string | undefined, { project, by }: Reader): string {
  const { says, guides: own = [] } = project === undefined ? {} : firstFor(project, by, home);
  const first = says === undefined ? [] : [says];
  if (name !== undefined)
    return [...after(...first), ownGuide(folder, name) ?? called(findExtensions(home)(), name)].join('\n\n');
  const { extensions, why } = triedExtensions(home);
  const uses = new Set(project === undefined ? extensions.map(({ id }) => id) : extensionsIn(project));
  const others = extensions.flatMap(guidesOf).filter(({ id, extension }) => uses.has(extension) && !own.includes(id));
  return [...after(...first, ...ownOf(extensions, own, uses)), firstGuide(folder, others, why)].join('\n\n');
}
