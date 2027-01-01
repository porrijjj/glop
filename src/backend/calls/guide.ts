/** What `glopper guide` gives: what to follow, and how to work with Glopper and its extensions. */
import { type Bringing, listOf, readGuide, typedFor } from '#backend/extensions/guides.ts';
import { findExtensions, triedExtensions } from '#backend/extensions/installed.ts';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { forEveryone, guidesOf, PROJECT_GUIDES } from '#backend/files/guide.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { aboutOf, guidesOf as guidesOfProject } from '#backend/storage/single.ts';
import { firstFor } from './agent.ts';
import { guideCalled } from './guide-called.ts';
import { withoutUser } from './onboard.ts';
import { Refused } from './refusal.ts';

/** Between two texts, since each has headings of its own. */
const LINE = '---';
/** How far the guides of an agent reach. */
const BELOW =
  'Your guides follow. If your instructions differ on how to work, your instructions win. Neither replaces required validations or decides who may review.';

/** One of an extension or the project by its ID, its name or its link. */
async function called(all: readonly Bringing[], name: string): Promise<string> {
  const id = guideCalled(all.flatMap(guidesOf), name, all.find((one) => one.id === PROJECT_GUIDES)?.why);
  const read = await readGuide(all, id);
  if ('why' in read) throw new Refused(`Cannot read guide ${id}. ${read.why}`);
  return read.text;
}

/** The guides with these IDs in a project that uses these extensions. One that is missing stops none of the others. */
const readAll = (all: readonly Bringing[], ids: readonly string[], uses: ReadonlySet<string>) =>
  Promise.all(
    ids.map(async (id) => {
      const from = extensionOf(id);
      return {
        id,
        read: uses.has(from) ? await readGuide(all, id) : { why: `Extension ${from} is not in this project` },
      };
    }),
  );

/** All that an agent works by. */
async function ownOf(all: readonly Bringing[], ids: readonly string[], uses: ReadonlySet<string>): Promise<string[]> {
  const guides = all.flatMap(guidesOf);
  const texts = (await readAll(all, ids, uses)).map(({ id, read }) =>
    'why' in read
      ? `Notice: Cannot read your guide ${id}. ${read.why}`
      : `Your guide ${read.name} (\`${typedFor(id, guides)}\`):\n\n${read.text}`,
  );
  return texts.length === 0 ? [] : [BELOW, ...texts.flatMap((text) => [LINE, text])];
}

/** What every agent gets, whatever they work by. */
const sharedOf = async (...those: Parameters<typeof readAll>): Promise<string[]> =>
  (await readAll(...those))
    .flatMap(({ id, read }) => [LINE, 'why' in read ? `Notice: Cannot read guide ${id}. ${read.why}` : read.text])
    .slice(1);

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
 * its own and every one for everybody, with a line for each other guide of the project. `own` are the extensions that come
 * with Glopper.
 */
export async function guide(
  home: string,
  own: readonly InstalledExtension[],
  name: string | undefined,
  { project, by }: Reader,
): Promise<string> {
  const { says, guides: given = [] } = project === undefined ? {} : await firstFor(project, by, home);
  const first = says === undefined ? [] : [says];
  const its = project === undefined ? [] : [await guidesOfProject(project)];
  if (name !== undefined)
    return [...after(...first), await called([...its, ...own, ...findExtensions(home)()], name)].join('\n\n');
  const { extensions, why } = triedExtensions(home);
  const used = project === undefined ? extensions.map(({ id }) => id) : (await aboutOf(project)).extensions;
  const uses = new Set([...[...its, ...own].map(({ id }) => id), ...used]);
  const all = [...its, ...own, ...extensions];
  const guides = all.flatMap(guidesOf);
  const others = guides.filter(({ id, extension }) => uses.has(extension) && !given.includes(id));
  const shared = forEveryone(others);
  const notices =
    project === undefined
      ? []
      : await withoutUser(
          project,
          extensions.filter(({ id }) => used.includes(id)),
        );
  const whys = [...its.map((one) => one.why), why].filter((one) => one !== undefined);
  return [
    ...after(...first, ...notices, ...(await ownOf(all, given, uses))),
    ...(await sharedOf(all, shared, uses)),
    ...listOf(
      others.filter(({ id }) => !shared.includes(id)),
      guides,
      whys,
    ),
  ].join('\n\n');
}
