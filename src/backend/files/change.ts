/** Collects a change to the saved files, so whatever refuses it leaves every file as it was. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import { ATTRIBUTES, keepingLineEndings } from './attributes.ts';
import { tooEarly } from './clock.ts';
import * as formats from './formats.ts';
import { fingerprint, newId } from './ids.ts';
import { type Format, read, Unreadable, written, writtenAfter, writtenApart } from './json.ts';
import { type AnyEvent, eventOf, type EventOf } from './of-type.ts';
import * as places from './places.ts';
import { type Copy, NotSaved, refusedIn, type Write } from './write.ts';

/** Events of one change are a millisecond apart, and nobody has to know that. */
const NOTICED = 1000;

/** What a file says. Refuses one that isn't UTF-8, since writing it again would change letters that nobody touched. */
function textOf(place: string, content: Buffer): string {
  const says = content.toString();
  if (!Buffer.from(says).equals(content))
    throw new NotSaved(`Nothing was saved because ${place} is not UTF-8 text. Save it as UTF-8 and try again`);
  return says;
}

/** What a file says that a change goes on from. Refuses one that nobody can read, by its name. */
export function saysIn<Of>(format: Format<Of>, place: string, content: string): Of {
  try {
    return read(format, content, () => {});
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error;
    const why = error.message.replaceAll('\n', ', ');
    throw new NotSaved(`Nothing was saved because of ${place}: ${why}`, { cause: error });
  }
}

export class Change {
  /** The folder of the project. */
  readonly root: string;
  readonly copies: Copy[] = [];
  /** What is in a file as it is now. */
  readonly fingerprint: (file: string) => string;
  readonly #writes = new Map<string, Write>();
  /** The last moment of each record that has one. */
  readonly #last = new Map<string, number>();
  /** The type of each record that something happened to. */
  readonly #kinds = new Map<string, formats.Typed>();

  constructor(root: string, fingerprintOf = fingerprint) {
    this.root = root;
    this.fingerprint = fingerprintOf;
  }

  get writes(): readonly Write[] {
    return [...this.#writes.values()];
  }

  /**
   * Refuses to save anything where nobody can look, since it would be saved as if nothing was there. Without the folder of
   * Glopper itself, nothing can be.
   */
  refuseShut(shut: ReadonlyMap<string, string>): void {
    for (const { place } of [{ place: places.HOME }, ...this.writes, ...this.copies])
      for (const [folder, code] of shut) if (places.isIn(place, folder)) throw refusedIn(folder, code);
  }

  /** Adds a text that isn't there yet. A deleted one still is, so nothing else ever gets its ID. */
  add<Of extends object>(format: Format<Of>, place: string, value: Of): void {
    this.make(place, writtenApart(format, value));
  }

  /** Makes a record with its first event, and returns its ID and folder. */
  record<Text extends formats.Work>(text: Text, first: EventOf<Text>, id = newId()): { id: string; place: string } {
    const place = places.newRecord(text.name, id);
    this.add<formats.Work>(formats.work(text), places.textOf(place), text);
    this.happened(place, first);
    return { id, place };
  }

  /** Says that a folder has the files of a record. It can have been that of a deleted one. */
  own(folder: string, work: string): void {
    const place = places.markerIn(folder);
    if (this.#isThere(place)) this.edit(formats.marker, place, () => ({ work }));
    else this.add(formats.marker, place, { work });
    this.keep(folder, work);
  }

  /** Says that a folder which was copied from that of a record has the files of another one. */
  disown(folder: string, work: string, formerly: string): void {
    this.edit(formats.marker, places.markerIn(folder), () => ({ work }));
    this.keep(folder, work, formerly);
  }

  /** Keeps Git from changing the files of a folder. */
  keep(folder: string, whose: string, formerly = whose): void {
    this.#rewrite(`${folder}/${ATTRIBUTES}`, (now) => keepingLineEndings(whose, now?.replaceAll(formerly, whose)));
  }

  /** Adds a paragraph at the end of a text that people write, unless it is in there. */
  addLine(place: string, line: string): void {
    this.#rewrite(place, (now = '') => {
      if (now.includes(line)) return now;
      const end = now.includes('\r\n') ? '\r\n' : '\n';
      return `${now.trim() === '' ? now : `${now.trimEnd()}${end}${end}`}${line}${end}`;
    });
  }

  /** Changes a file that isn't only Glopper's, or makes it. */
  #rewrite(place: string, change: (now: string | undefined) => string): void {
    const file = join(this.root, place);
    const before = existsSync(file) ? readFileSync(file) : undefined;
    const now = before && textOf(place, before);
    const content = change(now);
    if (content !== now) this.#writes.set(place, { place, content, before });
  }

  #saved(place: string): Write {
    const before = readFileSync(join(this.root, place));
    return { place, content: textOf(place, before), before };
  }

  /** Changes a text, beginning with what it says now. What is wrong with that stays as it is, unless this corrects it. */
  edit<Of extends object>(format: Format<Of>, place: string, change: (now: Of) => Of): void {
    const { before, content: now } = this.#writes.get(place) ?? this.#saved(place);
    const says = saysIn(format, place, now);
    const content = writtenAfter(format, says, change(says));
    if (content !== now) this.#writes.set(place, { place, content, before });
  }

  /**
   * Saves a text once more exactly as it is when `isWanted`, so that whatever would keep a change of it from being saved says
   * so now. Gives whether that was wanted.
   */
  again<Of>(format: Format<Of>, place: string, isWanted: (now: Of) => boolean): boolean {
    const now = this.#writes.get(place) ?? this.#saved(place);
    const isTried = isWanted(saysIn(format, place, now.content));
    if (isTried) this.#writes.set(place, now);
    return isTried;
  }

  /** The moment of the last event a record has. */
  #lastOf(record: string): number {
    const folder = join(this.root, places.eventsOf(record));
    let last = 0;
    for (const file of existsSync(folder) ? readdirSync(folder) : []) {
      const at = places.eventNamed(file)?.at ?? new Date(0);
      const why = tooEarly(at);
      if (why !== undefined)
        throw new NotSaved(`Nothing was saved because of ${places.eventsOf(record)}/${file}: ${why}`);
      last = Math.max(last, at.getTime());
    }
    return last;
  }

  /** What a record is, which says what can happen to it. */
  #kindOf(record: string): formats.Typed {
    const known = this.#kinds.get(record);
    if (known !== undefined) return known;
    const place = places.textOf(record);
    const { type, steps } = saysIn(formats.typed, place, (this.#writes.get(place) ?? this.#saved(place)).content);
    const kind = { type, ...(steps !== undefined && { steps }) };
    this.#kinds.set(record, kind);
    return kind;
  }

  /**
   * Adds an event to a record. Its name is never earlier than the last one, so a wrong clock can't put an answer before its
   * question. When that makes it wrong, the event says itself when it happened. One that happened to another record before does so too.
   */
  happened(record: string, event: AnyEvent, id = newId()): string {
    const now = Date.now();
    const at = Math.max(now, (this.#last.get(record) ?? this.#lastOf(record)) + 1);
    this.#last.set(record, at);
    const said = at - now < NOTICED ? event : { happened_at: new Date(now).toISOString(), ...event };
    this.make(places.eventAt(record, new Date(at), id), written(eventOf(this.#kindOf(record)), said));
    return id;
  }

  /**
   * Copies a file into a folder of the project and returns its place. A different file with that name keeps it, and this one
   * gets a number. A name that is too long for Git gets shorter.
   */
  copy(source: string, folder: string): string {
    const { base } = parse(source);
    const made = this.fingerprint(source);
    for (let n = 1; ; n += 1) {
      const place = `${folder}/${places.nameIn(folder, base, n > 1 ? n : undefined)}`;
      const pending = this.copies.find((one) => one.place.toLowerCase() === place.toLowerCase());
      const there = pending?.source ?? join(this.root, place);
      if (!existsSync(there)) {
        this.copies.push({ place, source, sha256: made });
        return place;
      }
      if (this.fingerprint(there) === made) return pending?.place ?? place;
    }
  }

  #isThere = (place: string): boolean => this.#writes.has(place) || existsSync(join(this.root, place));

  /** Copies a file of one folder into another one, where nothing is yet, to the same place or to `as`. It has to be as it was. */
  bring(
    from: string,
    to: string,
    { path, sha256, as = path }: { readonly path: string; readonly sha256: string; readonly as?: string },
  ): void {
    this.copies.push({ place: `${to}/${as}`, source: join(this.root, from, path), sha256 });
  }

  /** Adds a file with this in it. */
  make(place: string, content: string): void {
    if (this.#isThere(place)) throw new NotSaved(`${place} already exists; IDs cannot be reused, even after deletion`);
    this.#writes.set(place, { place, content, before: undefined });
  }
}
