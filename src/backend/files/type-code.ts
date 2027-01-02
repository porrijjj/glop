/**
 * What the `backend` of a file type gives as its default. A type only knows its files. It decides nothing about a record with stages, so
 * no status, approval or fingerprint depends on one, and what it gives back has no place for any.
 */
import { z } from 'zod';
import { loadedBy, read } from '#calls/page-says.ts';
import { atOnce } from './at-once.ts';
import { Unreadable } from './json.ts';
import { inWords, reasons } from './reasons.ts';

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
    /**
     * The files it says it loads once it runs, written like those. Its own code can load more, so nobody brings them along, but
     * whoever attaches it alone hears of them.
     */
    loads: z.array(z.string()).exactOptional(),
    /** What it calls itself, which is its name until somebody gives it another. */
    title: z.string().exactOptional(),
    /**
     * The pictures and the icons it has for whoever shows it in small, the best first, by paths like those or written out in
     * it. The first that is there counts.
     */
    pictures: z.array(z.string()).exactOptional(),
    icons: z.array(z.string()).exactOptional(),
    /** Whatever else its own page reads, such as a waveform. */
    more: z.json().exactOptional(),
  })
  .refine((one) => (one.width === undefined) === (one.height === undefined), {
    error: 'width and height must be provided together',
  });
export type Measured = z.output<typeof measured>;

const does = <Does>() => z.custom<Does>((one) => typeof one === 'function', 'must be a function').exactOptional();

const typeCode = z.strictObject({
  /** Gives nothing back for a file that is still being written, and leaves out what it can't read. */
  measure: does<(file: Content) => Measured | undefined>(),
});
export type TypeCode = z.output<typeof typeCode>;

const module = z.object({ default: typeCode });
/** Refuses one with anything that isn't above. */
export function typeCodeIn(given: unknown): TypeCode {
  const { data, error } = module.safeParse(given, { error: inWords });
  if (error) throw new Unreadable(reasons(error));
  return data.default;
}

/** What a type found out about a file, or a refusal of what has no place there. An empty file is still being written. */
export function measureWith({ measure }: TypeCode, file: Content): Measured | undefined {
  if (file.size === 0) return undefined;
  const found = measure ? atOnce(measure(file), 'measure') : {};
  if (!found) return undefined;
  const { data, error } = measured.safeParse(found, { error: inWords });
  if (error) throw new Unreadable(`invalid measure() return value: ${reasons(error)}`);
  return data;
}

/** Where an HTML file is while somebody reads it, so that whatever leads elsewhere can be told apart. */
const HERE = new URL('http://here.invalid/');
/** One that is written out in a page is small. */
const LONGEST = 10_000;

/** Those among them that came with the page, by their paths from its folder. */
const cameWith = (all: readonly URL[]): string[] =>
  all.flatMap(({ origin, pathname }) => (origin === HERE.origin && pathname !== '/' ? [pathname.slice(1)] : []));

/** What the tags of an HTML file load, as `measure` gives it. */
export const loadsOf = (page: string): string[] => [...new Set(cameWith(loadedBy(page, HERE)))];

/** The same, and those that are written out in it. */
const ownOf = (all: readonly URL[]) =>
  all.flatMap((one) => {
    if (one.protocol === 'data:') return one.href.length < LONGEST ? [one.href] : [];
    return cameWith([one]);
  });

/** What an HTML file has for whoever shows it in small, as `measure` gives it. What is on a website isn't among that. */
export function smallOf(page: string): Pick<Measured, 'title' | 'pictures' | 'icons'> {
  const { title, pictures, icons } = read(page, HERE);
  return { ...(title !== undefined && { title }), pictures: ownOf(pictures), icons: ownOf(icons) };
}
