/** Files the way cards, tiles, texts and the viewer show them. */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import type { Now } from '#backend/cache/now.ts';
import { fileAt, type SeenFile } from '#backend/cache/stored.ts';
import { typeNameOf, typeOf } from '#backend/files/file-type.ts';
import { addressOf, isAddress, withoutLinks } from '#backend/rules/files.ts';
import type { ListedFile, Property } from '#backend/rules/shapes.ts';
import type { Given } from '#calls/call.ts';
import type { file } from '#calls/shapes/files.ts';
import { shownSmall } from './cover.ts';
import { baseOf, ORIGINS, Origins, type Recorded } from './origins.ts';

export type File = Given<typeof file>;
export type Fact = File['info']['facts'][number];

export const dateFact = (id: string, name: string, at: number): Fact => ({
  id,
  name,
  kind: 'date-time',
  value: new Date(at).toISOString(),
});

export const updated = (seen?: SeenFile): Fact[] => (seen ? [dateFact('updated', 'Updated', seen.changed)] : []);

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
    this.#origins = new Origins(this.#known, this.placeOf);
  }

  /** From the folder of the project. */
  placeOf = (path: string): string => placeIn(this.#folder ?? '', path);

  /** The file as it is now, if it is there. */
  seen = (path: string): SeenFile | undefined =>
    this.#folder === undefined ? undefined : fileAt(this.#now.db, this.placeOf(path));

  #said({ properties = {} }: Recorded): Fact[] {
    return Object.entries(properties).flatMap(([id, value]) => {
      const property = this.#properties.get(id);
      if (!property) return [];
      const choice = property.choices?.find((one) => one.id === value);
      const { name, kind, icon } = property;
      return [{ id: `property:${id}`, name, kind, value: choice?.name ?? value, ...(icon && { icon }) }];
    });
  }

  #info(listed: ListedFile, name: string, known: Recorded, facts: readonly Fact[]): File['info'] {
    const lacking = ORIGINS.filter((kind) => known[kind] === undefined);
    return {
      ...(listed.note !== undefined && { note: listed.note }),
      facts: [
        { id: 'file', name: 'link' in listed ? 'Link' : 'File name', kind: 'text', value: name },
        ...facts,
        ...this.#said(known),
      ],
      ...this.#origins.of(known),
      ...(lacking.length > 0 && { unrecorded: lacking }),
    };
  }

  /** Nothing for a link that no type knows. */
  #type(path: string): Fact[] {
    const name = typeNameOf(this.#now.types, path) ?? (isAddress(path) ? undefined : 'Other file');
    return name === undefined ? [] : [{ id: 'type', name: 'File type', kind: 'file-type', value: name }];
  }

  #link(listed: Extract<ListedFile, { link: string }>, { facts }: How): File {
    const { link } = listed;
    const shown = shownSmall(this.#now, { path: link, ...(listed.name !== undefined && { name: listed.name }) });
    return { ...shown, info: this.#info(listed, link, listed, [...this.#type(link), ...(facts?.() ?? [])]) };
  }

  show(listed: ListedFile & { readonly sha256?: string }, how: How = {}): File {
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
      bytes: seen.bytes,
      at: new Date(seen.changed).toISOString(),
      info: this.#info(listed, path, known, [...this.#type(place), size, ...facts]),
    };
  }

  /** Finds one by what a report calls it. */
  listed = (path: string, others: readonly ListedFile[]): ListedFile =>
    others.find((one) => addressOf(one) === path) ?? { path, ...this.#known.get(path) };
}
