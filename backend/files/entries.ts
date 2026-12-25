/** What extensions bring to an extension point of glop, such as its types of files. Each point has a list of these. */
import { byCharacter } from '#backend/rules/lists.ts';
import { isWhole, wholeId } from '#backend/rules/whole-ids.ts';

export interface Entry {
  /** With its extension in front, such as `flags/flag`. One of glop itself has none, such as `image`. */
  readonly id: string;
  /** The ID of the extension that brings it. */
  readonly extension: string;
}

/** Those of glop come first, and then those of others by their ID. When somebody installed one never counts, so the order is the same on every computer. */
export const inOrder = <Of extends { readonly id: string }>(own: readonly Of[], others: readonly Of[]): Of[] => [
  ...own,
  ...others.toSorted((a, b) => byCharacter(a.id, b.id)),
];

/** Two extensions can use one ID for different things, so everything outside of them names both. */
export const entryId = (extension: string, id: string, { isOwn }: { readonly isOwn: boolean }): string =>
  isOwn ? id : wholeId(extension, id);

/** Those that a project has: all of glop, and those of the extensions it `uses`. */
export const entriesFor = <Of extends Entry>(all: readonly Of[], uses: ReadonlySet<string>): Of[] =>
  all.filter(({ id, extension }) => !isWhole(id) || uses.has(extension));

/** Where an entry of an extension wants to stand: right after or before another one, by the whole ID of that. */
interface Placed {
  readonly id: string;
  readonly after?: string;
  readonly before?: string;
}

/** Those that lead round in a circle, from one that never comes to an end. */
function circleFrom<Of extends Placed>(start: Of, next: (one: Of) => Of | undefined): Of[] {
  const seen: Of[] = [];
  let one: Of | undefined = start;
  while (one && !seen.includes(one)) {
    seen.push(one);
    one = next(one);
  }
  return one ? seen.slice(seen.indexOf(one)) : [];
}

/**
 * Those of glop in their own order, and each of the others right beside the one it names, behind those that went there
 * already. One that names none, or one that isn't here, goes to the end. So does the first by ID of those that only name
 * each other. They come as `inOrder` gives them.
 */
export function placed<Of extends Placed>(all: readonly Of[]): Of[] {
  const named = ({ after, before }: Of) => all.find(({ id }) => id === (after ?? before));
  const done = new Set<Of>();
  const withOthers = (one: Of): Of[] => {
    if (done.has(one)) return [];
    done.add(one);
    const there = (where: 'after' | 'before') => all.filter((other) => other[where] === one.id).flatMap(withOthers);
    return [...there('before'), one, ...there('after')];
  };
  const placedNow = all.filter((one) => !named(one)).flatMap(withOthers);
  for (const one of all) {
    if (done.has(one)) continue;
    const [first] = circleFrom(one, named).toSorted((a, b) => byCharacter(a.id, b.id));
    placedNow.push(...withOthers(first ?? one));
  }
  return placedNow;
}
