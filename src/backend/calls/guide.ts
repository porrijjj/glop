/** What `glopper guide` gives: what to follow, and how to work with Glopper and its extensions. */
import { choosable, type Own } from '#backend/extensions/choosable.ts';
import { type Bringing, listOf, readGuide, typedFor } from '#backend/extensions/guides.ts';
import { findExtensions } from '#backend/extensions/installed.ts';
import { forEveryone, type Guide, guidesOf, PROJECT_GUIDES } from '#backend/files/guide.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { aboutOf, guidesOf as guidesOfProject } from '#backend/storage/single.ts';
import { firstFor } from './agent.ts';
import { guideCalled } from './guide-called.ts';
import { withoutUser } from './onboard.ts';
import { Refused } from './refusal.ts';

/** Between two texts, since each has headings of its own. */
const LINE = '---';
/** What stands over the guides that the text above leads to in its sentences. They come last, each once. */
const MENTIONED = 'Guides mentioned above';
/** How far the guides of an agent reach. */
const BELOW =
  'Your guides follow. If your instructions differ on how to work, your instructions win. Neither replaces required validations or decides who may review.';

/** One of an extension or the project by its ID, its name or its link, and those that it mentions. */
async function called(all: readonly Bringing[], name: string): Promise<string[]> {
  const guides = all.flatMap(guidesOf);
  const id = guideCalled(guides, name, all.find((one) => one.id === PROJECT_GUIDES)?.why);
  const read = await readGuide(all, id);
  if ('why' in read) throw new Refused(`Cannot read guide ${id}. ${read.why}`);
  return [read.text, ...listOf(MENTIONED, untold([{ id, read }], guides), guides)];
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

type Reads = Awaited<ReturnType<typeof readAll>>;

/** What these lead to among the `guides`, without themselves. */
function mentionedIn(reads: Reads, guides: readonly Guide[]): Guide[] {
  const ids = new Set(reads.flatMap(({ read }) => ('why' in read ? [] : read.mentions)));
  return guides.filter(({ id }) => ids.has(id) && !reads.some((one) => one.id === id));
}

/** Those of them that no text says a line about. */
const untold = (reads: Reads, guides: readonly Guide[]): Guide[] =>
  mentionedIn(reads, guides).filter(({ id }) => !reads.some(({ read }) => 'told' in read && read.told.has(id)));

/** All that an agent works by. */
function ownOf(reads: Reads, guides: readonly Guide[]): string[] {
  const texts = reads.map(({ id, read }) =>
    'why' in read
      ? `Notice: Cannot read your guide ${id}. ${read.why}`
      : `Your guide ${read.name} (\`${typedFor(id, guides)}\`):\n\n${read.text}`,
  );
  return texts.length === 0 ? [] : [BELOW, ...texts.flatMap((text) => [LINE, text])];
}

/** What every agent gets, whatever they work by. */
const sharedOf = (reads: Reads): string[] =>
  reads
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
 * its own and every one for everybody, with a line for each other guide of the project, those that the texts mention
 * last. `own` are the extensions that come with Glopper.
 */
export async function guide(
  home: string,
  own: Own,
  name: string | undefined,
  { project, by }: Reader,
): Promise<string> {
  const { says, guides: given = [] } = project === undefined ? {} : await firstFor(project, by, home);
  const first = says === undefined ? [] : [says];
  const its = project === undefined ? [] : [await guidesOfProject(project)];
  if (name !== undefined)
    return [...after(...first), ...(await called([...its, ...own, ...findExtensions(home)()], name))].join('\n\n');
  const { inEvery, extensions, why } = choosable(home, own);
  const used = project === undefined ? extensions.map(({ id }) => id) : (await aboutOf(project)).extensions;
  const uses = new Set([...[...its, ...inEvery].map(({ id }) => id), ...used]);
  const all = [...its, ...inEvery, ...extensions];
  const guides = all.flatMap(guidesOf);
  const others = guides.filter(({ id, extension }) => uses.has(extension) && !given.includes(id));
  const shared = forEveryone(others);
  const [ownReads, sharedReads] = [await readAll(all, given, uses), await readAll(all, shared, uses)];
  const reads = [...ownReads, ...sharedReads];
  const mentioned = mentionedIn(reads, others);
  const notices =
    project === undefined
      ? []
      : await withoutUser(
          project,
          // A project gets one of Glopper without asking for it, so it need not have a user for that
          extensions.filter((one) => used.includes(one.id) && !own.includes(one)),
        );
  const whys = [...its.map((one) => one.why), why].filter((one) => one !== undefined);
  return [
    ...after(...first, ...notices, ...ownOf(ownReads, guides)),
    ...sharedOf(sharedReads),
    ...listOf(
      'Other guides',
      others.filter((one) => !shared.includes(one.id) && !mentioned.includes(one)),
      guides,
      whys,
    ),
    ...listOf(MENTIONED, untold(reads, others), guides),
  ].join('\n\n');
}
