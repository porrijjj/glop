/** What somebody writes and hasn't sent. It is in no project, where it would end up in Git. */
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { idFor } from './ids.ts';
import { saved, Unreadable } from './json.ts';
import type { Keeps } from './keeps.ts';
import { OwnText } from './own-text.ts';
import { anything, id, moment, text } from './pieces.ts';
import { NotSaved } from './write.ts';

/** Which window wrote it, and how often that one had written before. */
const turn = z.strictObject({ window: text, turn: z.number() });
type Turn = Readonly<z.infer<typeof turn>>;

/** A file that is added to it. `Keeps` has it. */
const added = z.strictObject({ id, name: text, bytes: z.number(), type: z.string().nullable() });
/** The text can be empty when there are files. */
const draft = z.strictObject({
  id,
  text: z.string(),
  files: z.array(added).exactOptional(),
  spot: anything.exactOptional(),
});
type Draft = Readonly<z.infer<typeof draft>>;

/** Whose it is, and where they write it. `project` is the ID it has on this computer. */
const place = z.strictObject({ project: z.string(), user: id, place: text });
type Place = Readonly<z.infer<typeof place>>;

const one = place.extend({ draft, from: turn, at: moment });
type One = Readonly<z.infer<typeof one>>;
const drafts = new OwnText('drafts', saved(1, z.strictObject({ drafts: z.array(one) })));

export const draftsChanged = drafts.changed;

/** Why nobody can read or write them, in words for whoever writes. None when what was thrown says it. */
function whyNot(keeps: Keeps, error: unknown): string | undefined {
  const file = drafts.called(keeps);
  const cause = error instanceof Unreadable ? error.cause : error; // what was wrong when the file was read
  if (cause instanceof Unreadable) {
    if (cause.format === 'none') return undefined;
    return cause.format === undefined
      ? `The drafts file at ${file} is corrupted; move or rename it to keep a copy so Glopper can create a new one`
      : `The drafts file ${cause.message}`;
  }
  const code = cause instanceof Error && 'syscall' in cause && 'code' in cause ? cause.code : undefined;
  if (code === 'ENOSPC') return 'There is not enough disk space to save drafts';
  if (code === 'EPERM' || code === 'EACCES' || code === 'EBUSY')
    return `Cannot write to the drafts file at ${file}; it may be protected or open in another program`;
  return undefined;
}

function inWords(keeps: Keeps, error: unknown): unknown {
  const why = whyNot(keeps, error);
  return why === undefined ? error : new NotSaved(why, { cause: error });
}

/** All of them, whosever they are. */
export async function draftsIn(keeps: Keeps): Promise<readonly One[]> {
  try {
    return (await drafts.read(keeps))?.drafts ?? [];
  } catch (error) {
    throw inWords(keeps, error);
  }
}

/** Whether something was saved under this ID for the record that `place` is about. */
export type IsSaved = (place: string, id: string) => boolean;

interface Sent extends Pick<Draft, 'id' | 'text'> {
  readonly files?: readonly { readonly id: string }[] | undefined;
}
/**
 * The ID under which these words and files of a draft are saved, whichever window sends them and however often, whether they
 * are a comment, a reply or an edit.
 */
export const sentAs = ({ id: own, text: words, files = [] }: Sent): string =>
  idFor(own, words.trim(), ...files.map((file) => file.id));
const wasSent = (at: string, own: Draft, isSaved: IsSaved) => isSaved(at, sentAs(own));

/** Nobody comes back to one after 90 days, and its record or its project can be gone. */
const LONGEST = 90 * 86_400_000;
/** Those that were not sent. */
const left = (all: readonly One[], project: string, isSaved: IsSaved) =>
  all.filter(
    (own) =>
      Date.now() - Date.parse(own.at) < LONGEST && !(own.project === project && wasSent(own.place, own.draft, isSaved)),
  );

/** What is at each place, and which window wrote it. It is more than one while no window knew of all of them. */
type Kept = Draft & { readonly from: Turn };
const keptIn = (all: readonly One[]): Kept[] => all.map((own) => ({ ...own.draft, from: own.from }));

/** Those of one user in one project, given all there are. */
export const draftsOf = (
  every: readonly One[],
  { project, user }: Omit<Place, 'place'>,
  isSaved: IsSaved,
): Record<string, Kept[]> => {
  const all = left(every, project, isSaved).filter((own) => own.project === project && own.user === user);
  return Object.fromEntries([...Map.groupBy(all, (own) => own.place)].map(([at, own]) => [at, keptIn(own)]));
};

interface Write {
  readonly draft: Draft | null;
  readonly from: Turn;
  /** Those that this window knew. */
  readonly was: readonly Turn[];
}
const isKnownTo = ({ from, was }: Write, own: One) =>
  own.from.window === from.window || was.some((known) => isDeepStrictEqual(known, own.from));

/** Asks something that depends on which drafts were sent. */
type Asks = <Of>(question: (isSaved: IsSaved) => Of) => Promise<Of>;

/**
 * Puts one in the place of those its window knew, and gives all that are there now. What another window wrote meanwhile stays
 * beside it, so it is still the same draft when it turns out to be sent. One that was sent is nothing to keep, and that is
 * asked only once its turn has come. While it goes on, nobody in this program may keep another one.
 */
export async function keepDraft(keeps: Keeps, its: Place, written: Write, asks: Asks): Promise<Kept[]> {
  const { draft: now, from } = written;
  let here: readonly One[] = [];
  const next = (before: readonly One[], isSaved: IsSaved) => {
    const mine =
      now && !wasSent(its.place, now, isSaved) ? { ...its, draft: now, from, at: new Date().toISOString() } : undefined;
    const all = left(before, its.project, isSaved);
    here = all.filter((own) => own.project === its.project && own.user === its.user && own.place === its.place);
    const others = all.filter((own) => !here.includes(own));
    if (here.some((own) => own.from.window === from.window && own.from.turn >= from.turn)) return all; // it came too late
    const isSame = (own: One) => own.from.window !== from.window && isDeepStrictEqual(own.draft, mine?.draft);
    here = here.filter((own) => isSame(own) || !isKnownTo(written, own));
    if (mine && !here.some(isSame)) here = [...here, mine];
    return [...others, ...here];
  };
  try {
    await drafts.change(keeps, async (saidBefore) => {
      const before = saidBefore?.drafts ?? [];
      const after = await asks((isSaved) => next(before, isSaved));
      await forget(keeps, filesIn(before), filesIn(after));
      return { drafts: after };
    });
  } catch (error) {
    throw inWords(keeps, error);
  }
  return keptIn(here);
}

const filesIn = (all: readonly One[]) =>
  new Set(all.flatMap(({ draft: { files = [] } }) => files.map((file) => file.id)));

/**
 * Forgets the files that nobody needs any more, while nobody else can put one into a draft. Another window can still write in
 * a draft that was sent, so a file stays for a while after it has left the last one. It never touches one that was in a draft
 * before, so nothing is lost when the drafts can't be saved.
 */
const forget = (keeps: Keeps, before: ReadonlySet<string>, after: ReadonlySet<string>): Promise<void> =>
  keeps.forgetUnsent(after, before.difference(after)).catch(() => {}); // the words matter more, and it goes another time

/** Where each of these files is, for the comment that gets it. */
export const unsentIn = (all: ReadonlyMap<string, string> | undefined, ids: readonly string[]): string[] =>
  ids.map((its) => {
    const file = all?.get(its);
    if (file === undefined)
      throw new NotSaved('An attached file is no longer available. Remove it and attach it again');
    return file;
  });
