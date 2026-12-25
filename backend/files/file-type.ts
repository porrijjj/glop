/**
 * What the `backend.ts` of a file type says. A type only knows its files. It decides nothing about an asset, so no status,
 * approval or fingerprint depends on one, and what it gives back has no place for any.
 */
import { z } from 'zod';
import { isAddress } from '#backend/rules/files.ts';

/** A file, read in pieces, so a long video is never all in memory. A piece past its end is shorter. */
export interface Content {
  readonly size: number;
  readonly read: (from: number, length: number) => Buffer;
}

const measured = z
  .strictObject({
    width: z.int().positive().exactOptional(),
    height: z.int().positive().exactOptional(),
    seconds: z.number().nonnegative().exactOptional(),
    /** It holds still in a list until somebody points at it. */
    moves: z.boolean().exactOptional(),
    /** The other files it needs to be shown, by the paths from its own folder just as they are written in it. */
    names: z.array(z.string()).exactOptional(),
    /** The files that a text shows between its words, written like those. It can be read without them. */
    shows: z.array(z.string()).exactOptional(),
    /** And those its links lead to. */
    leads: z.array(z.string()).exactOptional(),
    /** Whatever else its own page reads, such as a waveform. */
    more: z.json().exactOptional(),
  })
  .refine((one) => (one.width === undefined) === (one.height === undefined), {
    error: 'a width needs a height, and a height a width',
  });
export type Measured = z.output<typeof measured>;

const does = <Does>() => z.custom<Does>((one) => typeof one === 'function', 'this is no function');

const fileType = z.strictObject({
  name: z.string(),
  /** One of glop's own. */
  icon: z.string(),
  /** In small letters, such as `.png` or `.level.json`. Files with one can have a name of their own. */
  endings: z.record(z.string().regex(/^(?:\.[a-z0-9]+)+$/u), z.strictObject({ name: z.string().exactOptional() })),
  /** Whether one can be the cover of an asset. */
  cover: z.boolean(),
  /** Raised when `measure` finds something else than before, so every file is measured again. */
  version: z.int(),
  /** Gives nothing back for a file that is still being written, and leaves out what it can't read. */
  measure: does<(file: Content) => Measured | undefined>(),
  /** A spot in words, for whoever has to act on it. Throws when it isn't one. Without this there is nothing to point at. */
  spot: does<(spot: unknown) => string>().exactOptional(),
});
const module = z.object({ default: fileType });
export type FileType = z.output<typeof fileType> & { readonly id: string };

/** The type a `backend.ts` gives as its default. Refuses one with anything that isn't above. */
export const readFileType = (id: string, given: unknown): FileType => ({ ...module.parse(given).default, id });

/** What a type found out about a file, or a refusal of what has no place there. An empty file is still being written. */
export function measure(type: FileType, file: Content): Measured | undefined {
  const found = file.size === 0 ? undefined : type.measure(file);
  return found && measured.parse(found);
}

/** The longest ending wins, and then the first type. Nobody looks at what is behind a link, so its address has to say it. */
function fitting(types: readonly FileType[], file: string) {
  const name = (isAddress(file) ? new URL(file).pathname : file).toLowerCase();
  const all = types.flatMap((type) =>
    Object.keys(type.endings).flatMap((ending) => (name.endsWith(ending) ? [{ type, ending }] : [])),
  );
  return all.toSorted((a, b) => b.ending.length - a.ending.length)[0];
}

/** The type of a file or a link, by its path or its address. */
export const typeOf = (types: readonly FileType[], file: string): FileType | undefined => fitting(types, file)?.type;

/** What people call one, such as "Animated GIF". */
export function typeNameOf(types: readonly FileType[], file: string): string | undefined {
  const { type, ending = '' } = fitting(types, file) ?? {};
  return type?.endings[ending]?.name ?? type?.name;
}
