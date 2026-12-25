/** Files the way cards, tiles, texts and the viewer show them. */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import type { Now } from '#backend/cache/now.ts';
import { fileAt, type SeenFile } from '#backend/cache/stored.ts';
import { typeOf } from '#backend/files/file-type.ts';
import { addressOf, withoutLinks } from '#backend/rules/files.ts';
import type { ListedFile, Property } from '#backend/rules/shapes.ts';
import { shownSmall } from './cover.ts';
import { type Fact, type File, recordedFacts, typeFact, updated } from './facts.ts';
import { filesIn } from './in-text.ts';
import { baseOf, ORIGINS, Origins, type Recorded } from './origins.ts';

/** How to show one. */
interface How {
  /** What else is known about it, such as who handed it in. Without it, when it was changed. */
  readonly facts?: (seen?: SeenFile) => readonly Fact[];
  /** It belongs to a report, so one that is no longer the same is only named, and nothing newer passes for what somebody saw. */
  readonly isProof?: boolean;
}

/** Files that are listed together, so each can bring along what is recorded about the others. */
export class Files {
  readonly #now: Now;
  /** None while nobody knows where they are. */
  readonly #folder: string | undefined;
  readonly #known = new Map<string, Recorded>();
  readonly #properties: ReadonlyMap<string, Property>;
  readonly #origins: Origins;

  constructor(
    now: Now,
    folder: string | undefined,
    listed: readonly ListedFile[],
    properties: readonly Property[] = [],
  ) {
    this.#now = now;
    this.#folder = folder;
    // One listed twice, such as evidence that was also handed in, needs its sources only once
    for (const { path, note: _, ...said } of withoutLinks(listed))
      this.#known.set(path, { ...said, ...this.#known.get(path) });
    this.#properties = new Map(properties.map((property) => [property.id, property]));
    this.#origins = new Origins(this.#known, this.placeOf, (path) => this.seen(path) !== undefined);
  }

  /** From the folder of the project. */
  placeOf = (path: string): string => placeIn(this.#folder ?? '', path);

  /** The file as it is now, if it is there. */
  seen = (path: string): SeenFile | undefined =>
    this.#folder === undefined ? undefined : fileAt(this.#now.db, this.placeOf(path));

  #info(listed: ListedFile, name: string, known: Recorded, facts: readonly Fact[]): File['info'] {
    const lacking = ORIGINS.filter((kind) => known[kind] === undefined);
    return {
      ...(listed.note !== undefined && { note: listed.note }),
      facts: [
        { id: 'file', name: 'link' in listed ? 'Link' : 'File name', kind: 'text', value: name },
        ...facts,
        ...recordedFacts(this.#now, known, this.#properties),
      ],
      ...this.#origins.of(known),
      ...(lacking.length > 0 && { unrecorded: lacking }),
    };
  }

  #link(listed: Extract<ListedFile, { link: string }>, { facts }: How): File {
    const { link } = listed;
    const shown = shownSmall(this.#now, { path: link, ...(listed.name !== undefined && { name: listed.name }) });
    return { ...shown, info: this.#info(listed, link, listed, [...typeFact(this.#now, link), ...(facts?.() ?? [])]) };
  }

  show(listed: ListedFile & { readonly sha256?: string }, how: How = {}): File {
    const file = this.#one(listed, how);
    return { ...file, ...filesIn(this.#now, file, this.#at) };
  }

  /** What is at a place in the same folder, also when it is missing there. */
  #at = (place: string): File | undefined => {
    const folder = this.placeOf('');
    const path = place.slice(folder.length);
    const isListed = place.startsWith(folder) && (this.#known.has(path) || this.seen(path) !== undefined);
    return isListed ? this.#one({ path }) : undefined;
  };

  #one(listed: ListedFile & { readonly sha256?: string }, how: How = {}): File {
    if ('link' in listed) return this.#link(listed, how);
    const { path, sha256 } = listed;
    const known: Recorded = { ...this.#known.get(path), ...listed };
    const place = this.placeOf(path);
    const seen = this.seen(path);
    const now = seen?.found?.sha256;
    const isOther = now !== sha256 && seen?.found?.lineEndings.includes(sha256 ?? '') !== true;
    const facts = (how.facts ?? updated)(seen);
    const name = known.name ?? baseOf(path);
    if (!seen || (how.isProof === true && isOther)) {
      const state = seen ? 'changed' : 'missing';
      const type = typeOf(this.#now.types, place)?.id ?? null;
      return { path: place, name, type, preview: null, state, info: this.#info(listed, path, known, facts) };
    }
    const size: Fact = { id: 'size', name: 'Size', kind: 'bytes', value: seen.bytes };
    return {
      ...shownSmall(this.#now, { path: place, name }, seen),
      at: new Date(seen.changed).toISOString(),
      info: this.#info(listed, path, known, [...typeFact(this.#now, place), size, ...facts]),
    };
  }

  /** Finds one by what a report calls it. */
  listed = (path: string, others: readonly ListedFile[]): ListedFile =>
    others.find((one) => addressOf(one) === path) ?? { path, ...this.#known.get(path) };
}
