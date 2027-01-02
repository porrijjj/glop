/**
 * What an extension says of each type of file it brings, in the `file_types` of its `extension.json`, and what Glopper
 * finds out with that. Only `type-code.ts` runs any code of one.
 */
import { inExtension } from './folders.ts';
import { commentWith, HOME, isIn, recordOf } from './places.ts';
import { z } from 'zod';
import { isAddress } from '#backend/rules/files.ts';
import { ownId } from '#backend/rules/whole-ids.ts';
import { type Drawing, inFolder, isInOneFolder, notInOneFolder } from './drawn.ts';
import type { Entry } from './entries.ts';
import { anyIcon } from './icon.ts';
import { anyWord, path, text, word } from './pieces.ts';
import type { TypeCode } from './type-code.ts';

/** Of one that is coming, somebody can ask again. `broken` says why nobody can use it. */
export type Code<Does = TypeCode> = Does | 'coming' | { readonly broken: string };

/** Those that come with Glopper, by their IDs, so an extension can name them wherever Glopper isn't there to ask. */
export const OWN_FILE_TYPES = [
  'image',
  'video',
  'sound',
  'model',
  'markdown',
  'text',
  'code',
  'json',
  'table',
] as const;

export const fileType = z
  .strictObject({
    id: word,
    /** What people call one, such as "Image". */
    name: text,
    icon: anyIcon,
    /** In small letters, such as `.png` or `.level.json`. */
    endings: z.record(
      z.string().regex(/^(?:\.[a-z0-9]+)+$/u, 'use a lowercase file extension such as .png'),
      z.strictObject({
        /** Those have a name of their own, such as "Animated GIF". */
        name: text.exactOptional(),
        /** Those move. It is only for one on another website, since `measure` finds it out about any other. */
        moves: z.boolean().exactOptional(),
        /** What a browser has to know to show one, such as `image/png`. */
        media_type: text.exactOptional(),
      }),
    ),
    /** The page can show one straight from another website, so an address with such an ending is one too. */
    linked: z.boolean().exactOptional(),
    /** Whether one can be the cover of a record. */
    cover: z.boolean(),
    /** The JavaScript that measures one, and says a spot in it in words. */
    backend: path.exactOptional(),
    /** The JavaScript that draws one on the page. Without it, the page can't show one. */
    page: inFolder.exactOptional(),
    /** How it looks there. */
    style: inFolder.exactOptional(),
    /** Another type of file whose code measures and draws one, since that can read it as well. */
    viewer: anyWord.exactOptional(),
  })
  .refine(({ page, style }) => page !== undefined || style === undefined, { error: 'style requires page' })
  .refine(isInOneFolder, notInOneFolder)
  .refine(({ viewer, page }) => viewer === undefined || page === undefined, {
    error: 'use either page or viewer, not both',
  });

export interface FileType extends Omit<z.output<typeof fileType>, 'id' | 'page' | 'style'>, Entry, Drawing {
  /** Another one as soon as it could find something else in a file, so that is measured again. */
  readonly version: string;
  /** What draws one in place of its own, when it has the viewer of another type. */
  readonly draws?: Drawing;
  /** What its `backend` does, or that of its viewer. */
  readonly code: () => Code;
}

/** What it does, as far as anybody can use that now. */
export function workingCode(type: FileType): TypeCode | undefined {
  const code = type.code();
  return code === 'coming' || 'broken' in code ? undefined : code;
}

/** Why Glopper can't use all of it, one sentence each. This runs its code. */
export function wrongWith(
  type: Pick<FileType, 'id' | 'missing' | 'backend'> & { readonly code: () => Code<object> },
  what = 'File type',
): string[] {
  const code = type.code();
  return code !== 'coming' && 'broken' in code
    ? [...type.missing, `${what} ${ownId(type.id)}: could not load ${type.backend ?? ''}: ${code.broken}`]
    : [...type.missing];
}

interface Fitting {
  readonly type: FileType;
  /** What the end of its name is. */
  readonly ending: string;
}

/** The longest ending wins, and then the first type. */
const byEnding = (types: readonly FileType[], file: string): Fitting | undefined =>
  types
    .flatMap((type) =>
      Object.keys(type.endings).flatMap((ending) => (file.toLowerCase().endsWith(ending) ? [{ type, ending }] : [])),
    )
    .toSorted((a, b) => b.ending.length - a.ending.length)[0];

/** Nobody looks at what is behind a link, so its address has to say it. */
function fitting(types: readonly FileType[], file: string): Fitting | undefined {
  if (!isAddress(file)) return byEnding(types, file);
  const shown = types.filter(({ linked }) => linked === true);
  return byEnding(shown, new URL(file).pathname);
}

/** The type of a file or a link, by its path or its address. None for a link that only opens on its own website. */
export const typeOf = (types: readonly FileType[], file: string): FileType | undefined => fitting(types, file)?.type;

/** What is said of files with the ending of this one. */
function endingOf(types: readonly FileType[], file: string) {
  const { type, ending = '' } = fitting(types, file) ?? {};
  return type?.endings[ending];
}

/** Whether one on another website moves. */
export const doesMove = (types: readonly FileType[], address: string): boolean =>
  endingOf(types, address)?.moves === true;

/** What a browser has to know of one. */
export const mediaTypeOf = (types: readonly FileType[], file: string): string | undefined =>
  endingOf(types, file)?.media_type;

/** What people call one, such as "Animated GIF". */
export const typeNameOf = (types: readonly FileType[], file: string): string | undefined =>
  endingOf(types, file)?.name ?? typeOf(types, file)?.name;

/** With no sign that nobody can see, since people read its name before they start it. */
const STARTS = /^\P{C}+\.exe$/iu;

/**
 * Whether what lies here is a program that somebody can start, such as a game that the project builds. A copy that Glopper made
 * for a record can come from anywhere, so it never is one, and neither is what an extension or a tool needs.
 */
export function isStartable(place: string): boolean {
  if (!STARTS.test(place) || inExtension(place) !== undefined) return false;
  const record = recordOf(place);
  return record === undefined ? !isIn(place, HOME) : commentWith(record, place) === undefined;
}
