/**
 * What an extension says about itself in the `extension.json` at the top of its folder. People write it by hand, so unlike
 * the files of a project it leaves out what isn't there. Every path in it starts at that folder.
 */
import { z } from 'zod';
import { extensionProblems, rowProblems } from '#backend/rules/extension.ts';
import { duplicates } from '#backend/rules/lists.ts';
import { fileType } from './file-type.ts';
import { broughtForAssets, forAssets, type ForAssets } from './for-assets.ts';
import { parsed, Unreadable } from './json.ts';
import { address, hash, path, text, version, word } from './pieces.ts';
import { Problems } from './problems.ts';
import { command, OWN_FILE } from './run.ts';
import { isOlder, VERSION } from './version.ts';

export const EXTENSION = 'extension.json';
const GLOP = 'glop';
/** The guides that glop brings, which people read by these names. */
export const OWN_GUIDES: readonly string[] = ['start', 'making', 'reviewing', 'extending'];

/** A program that glop gets when a tool needs it. `file` is the one to start in the ZIP at that address. */
const packed = z.strictObject({ get: address, sha256: hash, file: path }).exactOptional();
const program = z.strictObject({
  version,
  'windows-x64': packed,
  'windows-arm64': packed,
  'mac-x64': packed,
  'mac-arm64': packed,
  'linux-x64': packed,
  'linux-arm64': packed,
});

const about = {
  id: word.refine((id) => id !== GLOP && !OWN_GUIDES.includes(id), 'glop uses this name itself, so use another'),
  name: text,
  version,
  /** When to use it, for an agent that looks for something to help. */
  about: text.max(1000, 'use at most 1000 characters, since agents read no more'),
  /** The oldest version of glop that knows all it says. */
  needs: z.tuple([
    z.strictObject({
      id: z.literal(GLOP, 'an extension can only list glop under needs, not other extensions yet'),
      version,
    }),
  ]),
};
const extension = z
  .strictObject({
    ...about,
    /** What to read first. It can lead to others beside it. */
    guide: path.exactOptional(),
    ...forAssets,
    file_types: z.array(fileType).exactOptional(),
    /** What has to run once, in its folder, before its tools can, and again when the file changes that says what it gets. */
    prepare: z.array(z.strictObject({ run: command, lock: path })).exactOptional(),
    programs: z.record(word, program).exactOptional(),
  })
  .check(({ value: { tools = [], prepare = [], programs = {} }, issues }) => {
    const all = [...prepare, ...tools];
    const starts = new Set(all.map(({ run: [first = ''] }) => first));
    for (const one of starts)
      if (!OWN_FILE.test(one) && !Object.hasOwn(programs, one))
        issues.push({
          code: 'custom',
          input: one,
          path: ['programs'],
          message: `there is no ${one}, so add it, or start a file of your own with ./ before its path`,
        });
  });
export type SavedExtension = z.infer<typeof extension>;

/** An extension on this computer. */
export interface InstalledExtension {
  readonly id: string;
  /** Where it is, as a whole path. */
  readonly folder: string;
  readonly name: string;
  readonly version: string | undefined;
  readonly about: string | undefined;
  /** What an agent reads first, from its folder. */
  readonly guide: string | undefined;
  /** What it brings to make assets with. None when it has no asset types, or when nobody can use it. */
  readonly forAssets: ForAssets | undefined;
  readonly fileTypes: NonNullable<SavedExtension['file_types']>;
  readonly prepare: NonNullable<SavedExtension['prepare']>;
  readonly programs: NonNullable<SavedExtension['programs']>;
  /** Why nobody can use it, in one sentence. */
  readonly why: string | undefined;
  /** What has to be corrected before anybody changes an asset of its asset types. */
  readonly problems: readonly string[];
}

/** What is known of one that nobody can use. */
export const nothingIn = (id: string, folder: string): InstalledExtension => ({
  id,
  folder,
  name: id,
  version: undefined,
  about: undefined,
  guide: undefined,
  forAssets: undefined,
  fileTypes: [],
  prepare: [],
  programs: {},
  why: undefined,
  problems: [],
});

/** Only this, since a newer glop can have changed everything else. */
const NEEDS = z.looseObject({ name: text, needs: z.array(z.looseObject({ id: z.string(), version })) });

/** One that only a newer glop understands, whatever else is in it. */
function newer(content: string): Pick<InstalledExtension, 'name' | 'why'> | undefined {
  const { data } = NEEDS.safeParse(parsed(content));
  const needs = data?.needs.find(({ id }) => id === GLOP)?.version;
  return data && needs !== undefined && isOlder(VERSION, needs)
    ? { name: data.name, why: `${data.name} needs glop ${needs} or newer, and this is ${VERSION}. Update glop` }
    : undefined;
}

/** What an extension calls itself. None when glop can't use that. */
export const idIn = (content: string): string | undefined =>
  z.looseObject({ id: about.id }).safeParse(parsed(content)).data?.id;

const typeProblems = (types: InstalledExtension['fileTypes']) => [
  ...duplicates(types, 'file type'),
  ...duplicates(
    types.flatMap(({ endings }) => Object.keys(endings).map((id) => ({ id }))),
    'file ending',
  ),
];

/** `content` is what the file of the extension `id` says, which is in `folder`. */
export function extensionIn(id: string, folder: string, content: string): InstalledExtension {
  const none = nothingIn(id, folder);
  const problems = new Problems();
  const place = `${folder}/${EXTENSION}`;
  const readable = (): SavedExtension | undefined => problems.read(extension, { text: () => content }, place);
  try {
    const known = newer(content);
    if (known) return { ...none, ...known };
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error; // which `readable` says as well
  }
  const said = readable();
  const all = problems.all.map(({ why }) => why);
  if (!said) return { ...none, why: `Cannot read extension ${id}. Fix ${place}: ${all.join('\n')}` };
  if (said.id !== id) return { ...none, why: `${folder} now contains extension ${said.id} instead of ${id}` };
  const { name, version: its, about: when, guide, prepare = [], programs = {} } = said;
  const { file_types: fileTypes = [] } = said;
  const brings = broughtForAssets(said);
  return {
    ...none,
    name,
    version: its,
    about: when,
    guide,
    forAssets: brings.asset_types.length > 0 ? brings : undefined,
    fileTypes,
    prepare,
    programs,
    problems: [...all, ...typeProblems(fileTypes), ...extensionProblems(brings)],
  };
}

/** Why a tool can't run. Somebody who works on an extension can use the rest of it while one of its tools is wrong. */
export function toolProblems(
  { forAssets: own, prepare }: InstalledExtension,
  tool: ForAssets['tools'][number],
): string[] {
  const runs = [...prepare, tool].flatMap(({ run }) =>
    (command.safeParse(run).error?.issues ?? []).map(({ message }) => `${run.join(' ')}: ${message}`),
  );
  return own ? runs.concat(rowProblems(own, tool)) : runs;
}
