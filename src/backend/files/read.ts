/** Reads what the saved files of a project say. */
import { tooEarly } from './clock.ts';
import { stagedEvent, byHandEvent, type StagedEvent, type ByHandEvent } from './events.ts';
import * as formats from './formats.ts';
import { idIn } from './ids.ts';
import type { Format } from './json.ts';
import type { Files, Found } from './look.ts';
import * as places from './places.ts';
import { saidNow } from './said.ts';
import { type LeftOut, notOpen, type Problem, Problems } from './problems.ts';

export { hasFolder } from './formats.ts';

/** An event with its ID and the moment it happened. The name of its file says both, unless the event itself knows better when. */
export type Happened<Event> = Event & { readonly id: string; readonly at: Date };
/** `order` is the moment in its name. Only that puts it in order, since the clock could have been wrong before it. */
export type Placed<Event> = Happened<Event> & { readonly order: Date };

/** A record with everything that happened to it, oldest first. */
interface Saved<Text, Event> {
  readonly id: string;
  readonly type: string;
  /** Which kind of its type it is, by the ID that has everywhere. Only a type with such kinds has one. */
  readonly subtype?: string;
  /** Its folder. */
  readonly place: string;
  readonly text: Text;
  readonly events: readonly Placed<Event>[];
}

/** Whether somebody deleted it. Then it counts as gone everywhere, and only its files stay. */
export const isDeleted = ({ events }: SavedRecord): boolean => events.some(({ what }) => what === 'deleted');

/** Work that somebody moves by hand, also of a type that an extension brings without stages. */
export interface SavedByHand extends Saved<formats.ByHandWork, ByHandEvent> {
  readonly withoutSteps: true;
}
export interface SavedStaged extends Saved<formats.StagedWork, StagedEvent> {
  /** The type of an extension that says which stages it has: its finer type, or its own when that is from one. */
  readonly stagedType: string;
  /**
   * The wrong values that are in its files and in nothing here, each with the ID of the event it is in. Whatever is written
   * from here into a new file has to name those it lacks.
   */
  readonly leftOut?: readonly (LeftOut & { readonly event: string | undefined })[];
  readonly parts: ReadonlyMap<string, formats.Part>;
  readonly folder: string | undefined;
  /** As in `Found`. */
  readonly shut?: readonly string[];
  /** What nobody can read could say where it stands. */
  readonly lost?: readonly Problem[];
}
export type SavedRecord = SavedByHand | SavedStaged;

/** Whether the rules about steps are for it. Its own file says so, and never the folder it is in. */
export const goesThroughStages = (saved: SavedRecord): saved is SavedStaged => !('withoutSteps' in saved);

/** What is read, with what is wrong in its files. The value is missing when nothing can be said without the wrong one. */
export interface Read<Of> {
  readonly value: Of;
  readonly problems: readonly Problem[];
}

/** What all records of a project share. */
export interface Shared {
  readonly project: formats.Project | undefined;
  readonly statuses: formats.Statuses | undefined;
  readonly properties: formats.Properties | undefined;
  readonly pages: formats.Pages | undefined;
  /** None as well for a project without the file, and the same for its validations and its tools. */
  readonly guides: formats.Guides | undefined;
  readonly validations: formats.Validations | undefined;
  readonly tools: formats.Tools | undefined;
  /** Also those that somebody deleted, since what they did still names them. */
  readonly users: ReadonlyMap<string, formats.User>;
  /** The files of these that are there and that nobody can read. What they say can't count as missing, only as unknown. */
  readonly lost: readonly Problem[];
}

/** Whether nobody can read this file, or one in this folder. */
export const isLostIn = (lost: readonly Problem[], place: string): boolean =>
  lost.some((one) => places.isIn(one.place, place));

/** What to say of something that only this file could tell, such as `Status is`. */
export const unread = (what: string, place: string): string => `${what} unavailable because ${place} could not be read`;

/** Why nobody can say where work stands. None while the statuses can be read. */
export const whyNoStatus = (lost: readonly Problem[]): string | undefined =>
  isLostIn(lost, places.STATUSES) ? unread('Status is', places.STATUSES) : undefined;

/** What is wrong with this file, when nobody can read it. */
export const whyLost = (lost: readonly Problem[], place: string): string | undefined =>
  lost.find((one) => one.place === place)?.why;

/** What somebody has to correct before anybody can tell which guides the project brings. */
export function whyNoGuides(lost: readonly Problem[]): string | undefined {
  const why = whyLost(lost, places.GUIDES);
  return why === undefined
    ? undefined
    : `this project's guides cannot be read. Fix this first: ${places.GUIDES}: ${why}`;
}

const inFolder = (all: Iterable<string>, folder: string) => [...all].filter((place) => place.startsWith(`${folder}/`));

class Reader {
  readonly problems = new Problems();
  readonly leftOut: NonNullable<SavedStaged['leftOut']>[number][] = [];
  readonly #files: Files;

  constructor(files: Files) {
    this.#files = files;
  }

  one<Of>(format: Format<Of>, place: string): Of | undefined {
    return this.problems.read(format, this.#files, place, (one) => {
      this.leftOut.push({ ...one, event: places.eventNamed(place)?.id });
    });
  }

  /** Every file by the ID that `named` finds in its place. */
  many<Of>(
    format: Format<Of>,
    all: readonly string[],
    named: (place: string) => string | undefined,
  ): [string, string, Of][] {
    const found = new Map<string, string[]>();
    for (const place of all) {
      const id = named(place);
      if (id === undefined) this.problems.lose(place, 'unexpected file name in glopper folder; move it elsewhere');
      else found.set(id, [...(found.get(id) ?? []), place]);
    }
    return Array.from(this.problems.apart(found)).flatMap(([id, place]) => {
      const value = this.one(format, place);
      return value === undefined ? [] : [[id, place, value]];
    });
  }

  /** Without those that somebody deleted. */
  there<Of extends { readonly deleted: boolean }>(
    format: Format<Of>,
    all: readonly string[],
    named: (place: string) => string | undefined,
  ): Map<string, Of> {
    return new Map(this.many(format, all, named).flatMap(([id, , one]) => (one.deleted ? [] : [[id, one]])));
  }

  /** In the order of their names, which is the one that counts. */
  events<Event extends { readonly what: string; readonly happened_at?: string }>(
    format: Format<Event>,
    { place, files }: Found,
  ): Placed<Event>[] {
    const all = this.many(
      format,
      inFolder(files, places.eventsOf(place)),
      (file) => places.eventNamed(file)?.id,
    ).flatMap(([id, file, event]) => {
      const order = places.eventNamed(file)?.at;
      if (!order) return [];
      const why = tooEarly(order);
      if (why !== undefined) this.problems.add(file, why);
      const at = event.happened_at === undefined ? order : new Date(event.happened_at);
      return [Object.assign({ id, at, order }, event)];
    });
    const folder = places.eventsOf(place);
    // One that nobody can read is still there, and can be that one
    const isWhole = this.#shutIn(folder).length === 0 && !isLostIn(this.problems.lost, folder);
    if (isWhole && !all.some((event) => event.what === 'created'))
      this.problems.add(place, 'creation event is missing; restore it from Git or delete the folder');
    return all;
  }

  #shutIn = (folder: string) => [...this.#files.shut].filter(([place]) => places.isIn(place, folder));

  /** Says what of a record nobody can look into. What was known of it still counts, and without that nobody knows all of it. */
  shut({ place: record, files }: Found): void {
    const said = new Set(this.problems.all.map(({ place }) => place));
    for (const [place, code] of this.#shutIn(record).filter(([one]) => !said.has(one)))
      if (files.some((file) => places.isIn(file, place))) this.problems.add(place, notOpen(code));
      else this.problems.lose(place, notOpen(code));
  }

  read<Of>(value: Of): Read<Of> {
    return { value, problems: this.problems.all };
  }
}

/** The ID of the user whose file this is. */
export const userOf = (place: string): string | undefined =>
  place.startsWith(`${places.TEAM}/`) ? idIn(places.nameOf(place) ?? '') : undefined;

export function readShared(files: Files): Read<Shared> {
  const reader = new Reader(files);
  const all = [...files.places.keys()];
  const { project, statuses, properties, pages, guides, validations, tools } = places.SETTINGS;
  const isThere = (place: string) => files.places.has(place) || files.shut.has(place);
  const shared = {
    project: reader.one(formats.project, project),
    statuses: reader.one(formats.statuses, statuses),
    properties: reader.one(formats.properties, properties),
    pages: reader.one(formats.pages, pages),
    guides: isThere(guides) ? reader.one(formats.guides, guides) : undefined,
    validations: isThere(validations) ? reader.one(formats.validations, validations) : undefined,
    tools: isThere(tools) ? reader.one(formats.tools, tools) : undefined,
    users: new Map(reader.many(formats.user, inFolder(all, places.TEAM), userOf).map(([id, , one]) => [id, one])),
  };
  return reader.read({ ...shared, lost: reader.problems.lost.filter(({ place }) => isThere(place)) });
}

/** Its files are in its own folder, so no other one is ever looked into for it. */
function readByHand(reader: Reader, found: Found, text: formats.ByHandWork): SavedByHand {
  const { id, place } = found;
  return { id, type: text.type, withoutSteps: true, place, text, events: saidNow(reader.events(byHandEvent, found)) };
}

type Shown = NonNullable<Extract<StagedEvent, { what: 'commented' }>['files']>[number];

/** The copies that a comment has lie in the folder of the record, and everything else a record with stages lists in that of its own. */
export function withPlace(file: Shown, record: string): Shown {
  if ('link' in file || 'sha256' in file || file.path.startsWith('/')) return file;
  const placed = <One extends { readonly path: string }>(one: One): One => ({ ...one, path: `/${record}/${one.path}` });
  return { ...placed(file), ...('needed' in file && { needed: file.needed.map(placed) }) };
}

const withPlaces = (event: Placed<StagedEvent>, record: string): Placed<StagedEvent> =>
  event.what === 'commented' && event.files
    ? { ...event, files: event.files.map((file) => withPlace(file, record)) }
    : event;

/** Where the files of a record with stages are, as `Found` says it. */
function filesOf({ place, folder, shut = [] }: Found, text: formats.StagedWork): Pick<SavedStaged, 'folder' | 'shut'> {
  return formats.hasFolder(text) ? { folder, shut } : { folder: places.madeOf(place) };
}

function readStaged(reader: Reader, found: Found, text: formats.StagedWork): SavedStaged {
  const { id, place } = found;
  const { type, subtype } = text;
  const events = saidNow(reader.events(stagedEvent, found)).map((event) => withPlaces(event, place));
  const parts = reader.there(formats.part, inFolder(found.files, places.partsOf(place)), places.wordOf);
  return {
    id,
    type,
    ...(subtype !== undefined && { subtype }),
    stagedType: subtype ?? type,
    place,
    text,
    parts,
    events,
    ...filesOf(found, text),
    leftOut: reader.leftOut,
  };
}

/** What the files of a record say. Only its own text knows what it is, and without that nobody can read what happened to it. */
export function readRecord(files: Files, found: Found): Read<SavedRecord | undefined> {
  const reader = new Reader(files);
  const place = places.textOf(found.place);
  const text = reader.one(formats.work(new Problems().read(formats.typed, files, place)), place);
  if (text && !formats.hasFolder(text) && found.folder !== undefined)
    reader.problems.add(places.markerIn(found.folder), `${found.id} has no folder in this project; delete this file`);
  const saved = text && (formats.isStaged(text) ? readStaged(reader, found, text) : readByHand(reader, found, text));
  reader.shut(found);
  const { lost } = reader.problems;
  return reader.read(saved && goesThroughStages(saved) && lost.length > 0 ? { ...saved, lost } : saved);
}
