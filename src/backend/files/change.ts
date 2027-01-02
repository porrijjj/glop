/** Collects a change to the saved files, so whatever refuses it leaves every file as it was. */
import type { Known } from './asked-for.ts';
import { ATTRIBUTES, keepingLineEndings } from './attributes.ts';
import * as formats from './formats.ts';
import { type Format, written, writtenAfter, writtenApart } from './json.ts';
import { type Outside, outsideNothing } from './outside.ts';
import { type AnyEvent, eventOf, type EventOf } from './of-type.ts';
import * as places from './places.ts';
import { sha256If, sha256Of } from './prints.ts';
import { contentIn, lastIn, saysIn, textOf } from './says.ts';
import { alreadyThere, type Copy, refusedAt, refusedIn, type Write } from './write.ts';

/** Events of one change are a millisecond apart, and nobody has to know that. */
const NOTICED = 1000;

/** Two names that only differ in capitals, or in how a letter is put together, are one file on some computers. */
const asFile = (name: string): string => name.normalize('NFC').toLowerCase();
export const isSameFile = (one: string, other: string): boolean => asFile(one) === asFile(other);

/**
 * It goes by what is known of the files. While something isn't known yet, it goes on without that, since then all of it is worked
 * out again, see `workedOut`.
 */
export class Change {
  /** The folder of the project. */
  readonly root: string;
  readonly #copies = new Map<string, Copy>();
  readonly known: Known;
  /** What the project calls the files that lie outside of it. */
  readonly outside: Outside;
  readonly #writes = new Map<string, Write>();
  /** The folders of the records that it adds, where nothing can be yet. */
  readonly #added: string[] = [];
  #ids = 0;
  /** The last moment of each record that has one. */
  readonly #last = new Map<string, number>();
  /** The type of each record that something happened to. */
  readonly #kinds = new Map<string, formats.Typed>();

  constructor(root: string, known: Known, outside = outsideNothing(root)) {
    this.root = root;
    this.known = known;
    this.outside = outside;
  }

  get copies(): readonly Copy[] {
    return [...this.#copies.values()];
  }

  get writes(): readonly Write[] {
    return [...this.#writes.values()];
  }

  /** An ID for something new. It is the same when the change is worked out again. */
  newId(): string {
    this.#ids += 1;
    return this.known.id(this.#ids - 1);
  }

  #isNew = (place: string): boolean => this.#added.some((record) => places.isIn(place, record));

  /** What is in a file, or null where there is none. */
  #content(place: string): Buffer | null | undefined {
    return this.#isNew(place) ? null : contentIn(place, this.known.content(place));
  }

  /**
   * What is in a file as it is now, by its place in the project or by its full path when it lies elsewhere on this computer.
   * Empty while that isn't known yet.
   */
  fingerprint(file: string): string {
    const print = this.known.print(file);
    return print === undefined ? '' : sha256Of(this.root, file, print);
  }

  /** The same for a place where a folder can be, or a link that leads out of the project. Those have none. */
  #sha256If(place: string): string | undefined {
    const print = this.known.print(place);
    return print && sha256If(this.root, place, print);
  }

  /** The names of all that is in a folder. */
  names(folder: string): readonly string[] {
    const names = this.#isNew(folder) ? [] : this.known.names(folder);
    if (names && 'code' in names) throw refusedIn(folder, names.code);
    return names ?? [];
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
  record<Text extends formats.Work>(
    text: Text,
    first: EventOf<Text>,
    id = this.newId(),
  ): { id: string; place: string } {
    const place = places.newRecord(text.name, id);
    this.#added.push(place);
    this.add<formats.Work>(formats.work(text), places.textOf(place), text);
    this.happened(place, first);
    return { id, place };
  }

  /** Says that a folder has the files of a record. It can have been that of a deleted one. */
  own(folder: string, work: string): void {
    const place = places.markerIn(folder);
    if (this.#content(place) === null) this.add(formats.marker, place, { work });
    else this.edit(formats.marker, place, () => ({ work }));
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
    const before = this.#content(place);
    if (before === undefined) return;
    const now = before === null ? undefined : textOf(place, before);
    const content = change(now);
    if (content !== now) this.#writes.set(place, { place, content, before: before ?? undefined });
  }

  /** The text that a file has now, for whoever makes others from it. Empty while that isn't known yet. */
  text(place: string): string {
    const now = this.#content(place);
    if (now === null) throw refusedAt(place, { code: 'ENOENT' });
    return now?.toString() ?? '';
  }

  /** What is in a file now, or will be. */
  #saved(place: string): Write | undefined {
    const pending = this.#writes.get(place);
    if (pending) return pending;
    const before = this.#content(place);
    if (before === null) throw refusedAt(place, { code: 'ENOENT' });
    return before && { place, content: textOf(place, before), before };
  }

  /** Changes a text, beginning with what it says now. What is wrong with that stays as it is, unless this corrects it. */
  edit<Of extends object>(format: Format<Of>, place: string, change: (now: Of) => Of): void {
    const now = this.#saved(place);
    if (!now) return;
    const says = saysIn(format, place, now.content);
    const content = writtenAfter(format, says, change(says));
    if (content !== now.content) this.#writes.set(place, { ...now, content });
  }

  /**
   * Saves a text once more exactly as it is when `isWanted`, so that whatever would keep a change of it from being saved says
   * so now. Gives whether that was wanted.
   */
  again<Of>(format: Format<Of>, place: string, isWanted: (now: Of) => boolean): boolean {
    const now = this.#saved(place);
    if (!now || !isWanted(saysIn(format, place, now.content))) return false;
    this.#writes.set(place, now);
    return true;
  }

  /** What a record is, which says what can happen to it. */
  #kindOf(record: string): formats.Typed | undefined {
    const known = this.#kinds.get(record);
    if (known !== undefined) return known;
    const place = places.textOf(record);
    const now = this.#saved(place);
    if (!now) return undefined;
    const { type, steps } = saysIn(formats.typed, place, now.content);
    const kind = { type, ...(steps !== undefined && { steps }) };
    this.#kinds.set(record, kind);
    return kind;
  }

  /**
   * Adds an event to a record. Its name is never earlier than the last one, so a wrong clock can't put an answer before its
   * question. When that makes it wrong, the event says itself when it happened. One that happened to another record before does so too.
   */
  happened(record: string, event: AnyEvent, id = this.newId()): string {
    const now = Date.now();
    const events = places.eventsOf(record);
    const at = Math.max(now, (this.#last.get(record) ?? lastIn(events, this.names(events))) + 1);
    this.#last.set(record, at);
    const said = at - now < NOTICED ? event : { happened_at: new Date(now).toISOString(), ...event };
    const kind = this.#kindOf(record);
    if (kind) this.make(places.eventAt(record, new Date(at), id), written(eventOf(kind), said));
    return id;
  }

  /**
   * Copies a file, named as for `fingerprint`, into a folder of the project and returns its place. A different file with that
   * name keeps it, and this one gets a number. A name that is too long for Git gets shorter.
   */
  copy(source: string, folder: string): string {
    const made = this.fingerprint(source);
    const names = this.names(folder);
    for (let n = 1; ; n += 1) {
      const name = places.nameIn(folder, source, n > 1 ? n : undefined);
      const wanted = `${folder}/${name}`;
      const pending = this.#copies.get(asFile(wanted));
      const there = names.find((one) => isSameFile(one, name));
      if (!pending && there === undefined) {
        this.#copies.set(asFile(wanted), { place: wanted, source, sha256: made });
        return wanted;
      }
      const place = pending?.place ?? `${folder}/${there}`;
      if ((pending?.sha256 ?? this.#sha256If(place)) === made) return place;
    }
  }

  /** Copies a file of one folder into another one, where nothing is yet, to the same place or to `as`. It has to be as it was. */
  bring(
    from: string,
    to: string,
    { path, sha256, as = path }: { readonly path: string; readonly sha256: string; readonly as?: string },
  ): void {
    const place = `${to}/${as}`;
    this.#copies.set(asFile(place), { place, source: `${from}/${path}`, sha256 });
  }

  /** Adds a file with this in it. Whether there is one already shows once it is saved. */
  make(place: string, content: string): void {
    if (this.#writes.has(place)) throw alreadyThere(place);
    this.#writes.set(place, { place, content, before: undefined, isMade: true });
  }
}
