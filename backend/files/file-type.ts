/**
 * What an extension says of each type of file it brings, in the `file_types` of its `extension.json`, and what glop finds out
 * with that. Only `type-code.ts` runs any code of one.
 */
import { z } from 'zod';
import { isAddress } from '#backend/rules/files.ts';
import { ownId } from '#backend/rules/whole-ids.ts';
import { iconName } from '#calls/shapes/icons.ts';
import { path, text, word } from './pieces.ts';
import type { Entry } from './entries.ts';
import { folderOf } from './places.ts';
import type { Elsewhere, TypeCode } from './type-code.ts';

/** Of one that is coming, somebody can ask again. `broken` says why nobody can use it. */
export type Code = TypeCode | 'coming' | { readonly broken: string };

/** The page gets nothing that lies beside this folder. */
const inFolder = path.regex(/\//u, 'put this into a folder of its own, since the page can read everything beside it');

export const fileType = z
  .strictObject({
    id: word,
    /** What people call one, such as "Image". */
    name: text,
    icon: iconName,
    /** In small letters, such as `.png` or `.level.json`. */
    endings: z.record(
      z.string().regex(/^(?:\.[a-z0-9]+)+$/u, 'use a file ending such as .png, in lowercase'),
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
    /**
     * No extension may count on this. It goes as soon as every link gets its picture the same way, from what its website says.
     *
     * What can only be seen on its own website, by the end of the name of that, such as `example.com`, or `*` for any
     * other.
     */
    websites: z
      .array(z.string().regex(/^(?:\*|[a-z0-9-]+(?:\.[a-z0-9-]+)+)$/u, 'use example.com, or *'))
      .exactOptional(),
    /** Whether one can be the cover of an asset. */
    cover: z.boolean(),
    /** The JavaScript that measures one, and says a spot in it in words. */
    backend: path.exactOptional(),
    /** The JavaScript that draws one on the page. Without it, the page can't show one. */
    page: inFolder.exactOptional(),
    /** How it looks there. */
    style: inFolder.exactOptional(),
  })
  .refine(({ page, style }) => page !== undefined || style === undefined, { error: 'a style needs a page' })
  .refine(({ page, style }) => page === undefined || style === undefined || style.startsWith(`${folderOf(page)}/`), {
    path: ['style'],
    error: 'put this in the same folder as page, since the browser cannot read files outside it',
  });

export interface FileType extends Omit<z.output<typeof fileType>, 'id'>, Entry {
  /** Another one as soon as it could find something else in a file, so that is measured again. */
  readonly version: string;
  /** Another one as soon as it could draw a file another way. */
  readonly drawing: string;
  /** Which of its files aren't there, one sentence each. */
  readonly missing: readonly string[];
  /** Where its extension is. It is no part of what is said, since the same one can be anywhere. */
  readonly folder: () => string;
  /** What its `backend` does. */
  readonly code: () => Code;
}

/** What it does, as far as anybody can use that now. */
export function workingCode(type: FileType): TypeCode | undefined {
  const code = type.code();
  return code === 'coming' || 'broken' in code ? undefined : code;
}

/** Why glop can't use all of it, one sentence each. This runs its code. */
export function wrongWith(type: FileType): string[] {
  const code = type.code();
  return code !== 'coming' && 'broken' in code
    ? [...type.missing, `File type ${ownId(type.id)}: could not load ${type.backend ?? ''}: ${code.broken}`]
    : [...type.missing];
}

interface Fitting {
  readonly type: FileType;
  /** What the end of its name is, or that of its website. */
  readonly ending: string;
  readonly elsewhere?: Elsewhere;
}

const longest = (all: readonly Fitting[]) => all.toSorted((a, b) => b.ending.length - a.ending.length)[0];

/** The longest ending wins, and then the first type. */
const byEnding = (types: readonly FileType[], file: string) =>
  longest(
    types.flatMap((type) =>
      Object.keys(type.endings).flatMap((ending) => (file.toLowerCase().endsWith(ending) ? [{ type, ending }] : [])),
    ),
  );

/** What its code says of an address. Without a word about any, it takes all of them. */
function elsewhereIn(type: FileType, address: URL): Elsewhere | undefined {
  const code = workingCode(type);
  if (!code) return undefined;
  return code.elsewhere ? code.elsewhere(address) : {};
}

const byWebsite = (types: readonly FileType[], address: URL) =>
  longest(
    types.flatMap((type) =>
      (type.websites ?? []).flatMap((website) => {
        const ending = website === '*' ? '' : website;
        const isThere = ending === '' || `.${address.hostname}`.endsWith(`.${ending}`);
        const elsewhere = isThere ? elsewhereIn(type, address) : undefined;
        return elsewhere ? [{ type, ending, elsewhere }] : [];
      }),
    ),
  );

/** Nobody looks at what is behind a link, so its address has to say it. */
function fitting(types: readonly FileType[], file: string): Fitting | undefined {
  if (!isAddress(file)) return byEnding(types, file);
  const address = new URL(file);
  const shown = types.filter(({ linked }) => linked === true);
  return byEnding(shown, address.pathname) ?? byWebsite(types, address);
}

/** What an address says about something that the page can't show itself. */
export const elsewhereOf = (types: readonly FileType[], address: string): Elsewhere | undefined =>
  fitting(types, address)?.elsewhere;

/** The type of a file or a link, by its path or its address. */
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
