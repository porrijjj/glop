/** Files the way cards, tiles, texts and the viewer show them. */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import type { Now } from '#backend/cache/now.ts';
import { fileAt, type SeenFile, sizeOf } from '#backend/cache/stored.ts';
import { typeOf } from '#backend/files/file-type.ts';
import { addressOf, isAddress, otherFile, outsideFile, withoutLinks } from '#backend/rules/files.ts';
import type { ListedFile, Property } from '#backend/rules/shapes.ts';
import { shownSmall } from './cover.ts';
import { type Fact, type File, programFact, recordedFacts, typeFact, updated } from './facts.ts';
import { filesIn } from './in-text.ts';
import { type Named, nameFrom, type Origin, ORIGINS, Origins, type Past, type Recorded } from './origins.ts';

type Since = NonNullable<Named['state']>;

/** How to show one. */
interface How {
  /** What else is known about it, such as who attached it. Without it, when it was changed. */
  readonly facts?: (seen?: SeenFile) => readonly Fact[];
  /** It shows what somebody found, so one that is no longer the same is only named, and nothing newer passes for what somebody saw. */
  readonly isProof?: boolean;
}

interface Known {
  readonly properties?: readonly Property[] | undefined;
  /** Only of those of a record. Nobody works it out before something was made from another file. */
  readonly past?: () => Past | undefined;
}

/** Files that are listed together, so each can bring along what is recorded about the others. */
export class Files {
  readonly #now: Now;
  /** None while nobody knows where they are. */
  readonly #folder: string | undefined;
  readonly #known = new Map<string, Recorded & { readonly sha256?: string }>();
  readonly #properties: ReadonlyMap<string, Property>;
  readonly #past: (() => Past | undefined) | undefined;
  #paths: ReadonlySet<string> | undefined;
  readonly #origins: Origins;
  readonly #others = new Map<string, Files | undefined>();

  constructor(
    now: Now,
    folder: string | undefined,
    listed: readonly ListedFile[],
    { properties = [], past }: Known = {},
  ) {
    this.#past = past;
    this.#now = now;
    this.#folder = folder;
    // One listed twice, such as evidence that is also attached, needs its sources only once
    for (const { path, note: _, ...said } of withoutLinks(listed))
      this.#known.set(path, { ...said, ...this.#known.get(path) });
    this.#properties = new Map(properties.map((property) => [property.id, property]));
    this.#origins = new Origins(this.#named, this.placeOf, (path) => this.seen(path) !== undefined);
  }

  /** From the folder of the project. A link stays what it is. */
  placeOf = (path: string): string => (isAddress(path) ? path : placeIn(this.#folder ?? '', path));

  /** The file as it is now, if it is there. */
  seen = (path: string): SeenFile | undefined =>
    this.#folder === undefined ? undefined : fileAt(this.#now.db, this.placeOf(path));

  /** The files of other work, which one that uses it can name. None when that is gone. */
  #of(id: string): Files | undefined {
    if (!this.#others.has(id)) {
      const own = this.#past?.()?.other(id);
      const properties = own?.here.extension.file_properties;
      this.#others.set(id, own && new Files(this.#now, own.saved.folder, own.files, { properties, past: () => own }));
    }
    return this.#others.get(id);
  }

  /** Whether a file is still what it was. Git can change how its lines end. */
  #isStill(seen: SeenFile | undefined, sha256: string | undefined): boolean {
    return seen?.found?.sha256 === sha256 || seen?.found?.lineEndings.includes(sha256 ?? '') === true;
  }

  /** A file that another one was made from or with, as it was then. */
  #named = (origin: Origin, path: string): Named => {
    const other = otherFile(path);
    if (other) {
      const its = this.#of(other.id);
      if (!its) return { path: other.path, file: undefined, isThere: false, state: 'missing' };
      return { of: its.#origins, ...its.#named({ ...origin, path: other.path }, other.path) };
    }
    const file = this.#past?.()?.ever.named(origin) ?? this.#known.get(path);
    const state = this.since(path, file?.sha256);
    return { path, file, isThere: state === undefined || state === 'replaced', ...(state && { state }) };
  };

  /** What became of a file with this fingerprint, if it isn't one of now any more. */
  since(path: string, sha256: string | undefined): Since | undefined {
    const seen = this.seen(path);
    if (!seen) return 'missing';
    if (seen.found?.isAway === true) return 'not here';
    if (sha256 !== undefined && !this.#isStill(seen, sha256)) return 'changed';
    const past = this.#past?.();
    this.#paths ??= past && new Set(past.files.map(addressOf));
    return this.#paths?.has(path) === false ? 'replaced' : undefined;
  }

  #info(listed: ListedFile, name: string, known: Recorded, facts: readonly Fact[]): File['info'] {
    const lacking = ORIGINS.filter((kind) => known[kind] === undefined);
    return {
      ...(listed.note !== undefined && { note: listed.note }),
      facts: [
        { id: 'file', name: 'link' in listed ? 'Link' : 'File name', kind: 'text', value: name.replace(/^\//u, '') },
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
    // Whoever wants to open one that isn't in the project has to know where else it is
    const full = this.#now.folders.file(file.path);
    return {
      ...file,
      ...(full !== undefined && { full }),
      ...filesIn(this.#now, file, this.#at),
      ...this.#needed(listed),
    };
  }

  #needed(listed: ListedFile): Pick<File, 'needed'> {
    if ('link' in listed || !listed.needed) return {};
    const places = listed.needed.map(({ path }) => this.placeOf(path));
    return { needed: { files: places.length, bytes: sizeOf(this.#now.db, places) } };
  }

  /** What is at a place in the same folder, also when it is missing there. */
  #at = (place: string): File | undefined => {
    const folder = this.placeOf('');
    const isNear = place.startsWith(folder) || outsideFile(place) !== undefined;
    const own = outsideFile(place) ? place : place.slice(folder.length);
    const path = isNear ? own : `/${place}`;
    return this.#known.has(path) || (isNear && this.seen(path) !== undefined) ? this.#one({ path }) : undefined;
  };

  #one(listed: ListedFile & { readonly sha256?: string }, how: How = {}): File {
    if ('link' in listed) return this.#link(listed, how);
    const { path, sha256, program } = listed;
    const known: Recorded = { ...this.#known.get(path), ...listed };
    const place = this.placeOf(path);
    const seen = this.seen(path);
    const isAway = seen?.found?.isAway === true;
    const facts = (how.facts ?? updated)(isAway ? undefined : seen);
    if (!seen || isAway || (how.isProof === true && !this.#isStill(seen, sha256))) {
      const there = isAway ? 'not here' : 'changed';
      const state = seen ? there : 'missing';
      const type = typeOf(this.#now.types, place)?.id ?? null;
      const name = known.name ?? nameFrom(path);
      return { path: place, name, type, preview: null, state, info: this.#info(listed, path, known, facts) };
    }
    const small = shownSmall(
      this.#now,
      { path: place, ...(known.name !== undefined && { name: known.name }), ...(program !== undefined && { program }) },
      seen,
    );
    const size: Fact = { id: 'size', name: 'Size', kind: 'bytes', value: small.bytes ?? seen.bytes };
    return {
      ...small,
      at: new Date(seen.changed).toISOString(),
      info: this.#info(listed, path, known, [...typeFact(this.#now, place), ...programFact(program), size, ...facts]),
    };
  }

  /** What others are compared with: one of `all`, or one of what the record uses. */
  compared(path: string, all: readonly ListedFile[]): File {
    const other = otherFile(path);
    const its = other && this.#of(other.id);
    if (its) return its.compared(other.path, its.#past?.()?.files ?? []);
    return this.show(this.listed(path, all), { isProof: true });
  }

  /** Finds one by what a result calls it. */
  listed = (path: string, others: readonly ListedFile[]): ListedFile =>
    others.find((one) => addressOf(one) === path) ?? { path, ...this.#known.get(path) };
}
