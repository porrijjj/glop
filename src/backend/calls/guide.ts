/** What `glopper guide` gives: what to follow, and how to work with Glopper and its extensions. */
import { type Bringing, firstGuide, ownGuide, readGuide, typedFor } from '#backend/extensions/guides.ts';
import { findExtensions, triedExtensions } from '#backend/extensions/installed.ts';
import { guidesOf, PROJECT_GUIDES } from '#backend/files/guide.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { aboutOf, guidesOf as guidesOfProject } from '#backend/storage/single.ts';
import { firstFor } from './agent.ts';
import { guideCalled } from './guide-called.ts';
import { Refused } from './refusal.ts';

/** Between two texts, since each has headings of its own. */
const LINE = '---';
/** How far the guides of an agent reach. */
const BELOW =
  'Your guides follow. If your instructions differ on how to work, your instructions win. Neither replaces required validations or decides who may review.';

/** What Glopper itself says about the same work, each once. */
const goneOnFrom = (folder: string, reads: readonly { readonly with: readonly string[] }[]): string[] =>
  [...new Set(reads.flatMap((one) => one.with))].flatMap((id) => ownGuide(folder, id) ?? []);

/** One of an extension or the project by its ID, its name or its link. */
async function called(all: readonly Bringing[], folder: string, name: string): Promise<string> {
  const id = guideCalled(all.flatMap(guidesOf), name, all.find((one) => one.id === PROJECT_GUIDES)?.why);
  const read = await readGuide(all, id);
  if ('why' in read) throw new Refused(`Cannot read guide ${id}. ${read.why}`);
  return [...goneOnFrom(folder, [read]), read.text].join(`\n\n${LINE}\n\n`);
}

/** All that an agent works by in a project that uses these extensions. One that is missing stops none of the others. */
async function ownOf(
  all: readonly Bringing[],
  { folder, ids }: { readonly folder: string; readonly ids: readonly string[] },
  uses: ReadonlySet<string>,
): Promise<string[]> {
  const guides = all.flatMap(guidesOf);
  const reads = await Promise.all(
    ids.map(async (id) => {
      const from = extensionOf(id);
      const read = uses.has(from) ? await readGuide(all, id) : { why: `Extension ${from} is not in this project` };
      return 'why' in read
        ? { with: [], text: `Notice: Cannot read your guide ${id}. ${read.why}` }
        : { with: read.with, text: `Your guide ${read.name} (\`${typedFor(id, guides)}\`):\n\n${read.text}` };
    }),
  );
  const texts = [...goneOnFrom(folder, reads), ...reads.map(({ text }) => text)];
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
export async function guide(
  home: string,
  folder: string,
  name: string | undefined,
  { project, by }: Reader,
): Promise<string> {
  const { says, guides: own = [] } = project === undefined ? {} : await firstFor(project, by, home);
  const first = says === undefined ? [] : [says];
  const its = project === undefined ? [] : [await guidesOfProject(project)];
  if (name !== undefined)
    return [
      ...after(...first),
      ownGuide(folder, name) ?? (await called([...its, ...findExtensions(home)()], folder, name)),
    ].join('\n\n');
  const { extensions, why } = triedExtensions(home);
  const uses = new Set(project === undefined ? extensions.map(({ id }) => id) : (await aboutOf(project)).extensions);
  for (const { id } of its) uses.add(id);
  const all = [...its, ...extensions];
  const guides = all.flatMap(guidesOf);
  const others = guides.filter(({ id, extension }) => uses.has(extension) && !own.includes(id));
  const whys = [...its.map((one) => one.why), why].filter((one) => one !== undefined);
  return [
    ...after(...first, ...(await ownOf(all, { folder, ids: own }, uses))),
    firstGuide(folder, others, guides, whys),
  ].join('\n\n');
}
