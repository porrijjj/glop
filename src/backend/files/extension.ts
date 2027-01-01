/**
 * What an extension says about itself in the `extension.json` at the top of its folder. People write it by hand, so unlike
 * the files of a project it leaves out what isn't there. Every path in it starts at that folder.
 */
import { z } from 'zod';
import { type ExtensionProblems, problemsIn, strangeIcons, strangeTypes } from './extension-problems.ts';
import { broughtForWork, forWork, type ForWork } from './for-work.ts';
import { GLOPPER, type Need, needed } from './extension-needs.ts';
import { broughtForPage, type ForPage, forPage, NOTHING_FOR_PAGE } from './for-page.ts';
import { parsed, saved, Unreadable, withoutNumber } from './json.ts';
import { extensionId, ownVersion, text, version } from './pieces.ts';
import { Problems } from './problems.ts';
import { forTools, type Starting } from './run.ts';
import { isOlder, VERSION } from './version.ts';

export const EXTENSION = 'extension.json';
/** It rises when an `extension.json` that somebody wrote already would stop being valid or mean something else. `needs` says the rest. */
const FORMAT = 6;
const about = {
  id: extensionId,
  name: text,
  version,
  /** When to use it, for an agent that looks for something to help. */
  about: text.max(1000, 'use at most 1000 characters'),
  /** The oldest version of Glopper that knows all it says, and of each other extension that it builds on. */
  needs: needed,
};
const extension = z
  .strictObject({
    ...about,
    ...forWork,
    ...forPage,
    ...forTools,
  })
  .refine(({ id, needs }) => needs.every((one) => one.id !== id), {
    path: ['needs'],
    error: 'cannot list this extension itself',
  });
export type SavedExtension = z.infer<typeof extension>;
const extensionFormat = saved(FORMAT, extension);

/** An extension on this computer. */
export interface InstalledExtension extends ForPage, ExtensionProblems, Starting {
  readonly id: string;
  readonly version: string | undefined;
  readonly about: string | undefined;
  /** Where it came from, which decides how somebody gets a newer one. Settings can only update what is from a repo on GitHub. */
  readonly origin: 'Glopper' | 'elsewhere' | { readonly repo: string };
  /** The other extensions that it builds on, each with the oldest version that will do. */
  readonly needs: readonly Need[];
  /** What it brings to make records with. None when it has nothing for any type, or when nobody can use it. */
  readonly forWork: ForWork | undefined;
  /** Whether it lists types of work, which is known also before those are that they are subtypes of. */
  readonly hasTypes: boolean;
  /** Why nobody can use it, in one sentence. */
  readonly why: string | undefined;
  /** Set when that is only its format, so a newer version of it can work. */
  readonly isOutdated: boolean;
}

/** What is known of one that nobody can use. */
export const nothingIn = (id: string, folder: string): InstalledExtension => ({
  id,
  folder,
  name: id,
  version: undefined,
  about: undefined,
  origin: 'Glopper',
  needs: [],
  forWork: undefined,
  hasTypes: false,
  ...NOTHING_FOR_PAGE,
  prepare: [],
  programs: {},
  why: undefined,
  isOutdated: false,
  problems: [],
  stopping: [],
  wrong: [],
});

/** Only this, since anything else can be newer than this Glopper. */
const NEEDS = z.looseObject({
  name: text,
  version: z.unknown(),
  needs: z.array(z.looseObject({ id: z.string(), version: ownVersion })),
});

/** What it says in the format of this Glopper, which comes before every field in it. */
const inOurs = (content: string) => withoutNumber(parsed(content), FORMAT);

/** One that only a newer Glopper understands, whatever else is in it. */
function newer(content: string): Pick<InstalledExtension, 'name' | 'why'> | undefined {
  const { data } = NEEDS.safeParse(inOurs(content));
  const needs = data?.needs.find(({ id }) => id === GLOPPER)?.version;
  // With its version, since the one that is here already can still work
  const own = [data?.name, version.safeParse(data?.version).data].filter((one) => one !== undefined).join(' ');
  return data && needs !== undefined && isOlder(VERSION, needs)
    ? { name: data.name, why: `${own} needs Glopper ${needs} or newer, and you have ${VERSION}. Update Glopper first.` }
    : undefined;
}

/** One in an older format. Its version is what tells whether there is a newer one to get. */
function outdated(id: string, content: string): Pick<InstalledExtension, 'name' | 'version' | 'why' | 'isOutdated'> {
  const said = z.looseObject({ format: z.unknown(), name: z.unknown(), version: z.unknown() }).parse(parsed(content));
  const name = text.safeParse(said.name).data ?? id;
  const why = `Extension ${name} uses an older format.`;
  return { name, version: version.safeParse(said.version).data, why, isOutdated: true };
}

/** What the extension in `from` calls itself. None when Glopper can't use that. */
export function idIn(content: string, from: string): string | undefined {
  try {
    return z.looseObject({ id: about.id }).safeParse(inOurs(content)).data?.id;
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error;
    throw new Unreadable(`Could not read ${EXTENSION} in ${from}: ${error.message}`, { cause: error });
  }
}

/** `content` is what the file of the extension `id` says, which is in `folder`. `others` are those that it needs, as far as anybody knows them. */
export function extensionIn(
  id: string,
  folder: string,
  content: string,
  others: readonly InstalledExtension[] = [],
): InstalledExtension {
  const none = nothingIn(id, folder);
  const problems = new Problems();
  const place = `${folder}/${EXTENSION}`;
  const readable = (): SavedExtension | undefined => problems.read(extensionFormat, { text: () => content }, place);
  try {
    const known = newer(content);
    if (known) return { ...none, ...known };
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error;
    // The one who uses it can't correct that. Anything else `readable` says as well
    if (error.format === 'older') return { ...none, ...outdated(id, content) };
    if (error.format === 'newer') return { ...none, why: `Could not read extension ${id}: ${error.message}` };
  }
  const said = readable();
  const all = problems.all.map(({ why }) => why);
  const unread = (whys: readonly string[]) => ({
    ...none,
    why: `Could not read extension ${id} (${place}): ${whys.join('\n')}`,
  });
  if (!said) return unread(all);
  if (said.id !== id) return { ...none, why: `${folder} now contains extension ${said.id} instead of ${id}` };
  const known = { needs: said.needs, others };
  const strange = [...strangeTypes(said, known), ...strangeIcons(said, known)];
  if (strange.length > 0) return unread(strange);
  const { name, version: its, about: when, prepare = [], programs = {} } = said;
  const needs = said.needs.filter((one) => one.id !== GLOPPER);
  const brings = broughtForWork(said, others);
  const drawn = broughtForPage(said);
  return {
    ...none,
    name,
    version: its,
    about: when,
    needs,
    forWork: brings.types.length + brings.others.types.length > 0 ? brings : undefined,
    hasTypes: (said.types ?? []).length > 0,
    ...drawn,
    prepare,
    programs,
    ...problemsIn(said, { forWork: brings, forPage: drawn }, { unfit: all, others }),
  };
}
