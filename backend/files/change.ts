/** Collects a change to the saved files, so whatever refuses it leaves every file as it was. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import { ATTRIBUTES, keepingLineEndings } from './attributes.ts';
import { tooEarly } from './clock.ts';
import { assetEvent, taskEvent, type AssetEvent, type TaskEvent } from './events.ts';
import * as formats from './formats.ts';
import { fingerprint, newId } from './ids.ts';
import { type Format, read, written, writtenApart } from './json.ts';
import * as places from './places.ts';
import { type Copy, NotSaved, type Write } from './write.ts';

/** Events of one change are a millisecond apart, and nobody has to know that. */
const NOTICED = 1000;

export class Change {
  /** The folder of the project. */
  readonly root: string;
  readonly copies: Copy[] = [];
  readonly #writes = new Map<string, Write>();
  /** The last moment of each record that has one. */
  readonly #last = new Map<string, number>();

  constructor(root: string) {
    this.root = root;
  }

  get writes(): readonly Write[] {
    return [...this.#writes.values()];
  }

  /** Adds a text that isn't there yet, or takes the place of a deleted one, such as a part with the same ID. */
  add<Of extends object>(format: Format<Of>, place: string, value: Of): void {
    if (this.#isDeleted(format, place)) this.edit(format, place, () => value);
    else this.make(place, writtenApart(format, value));
  }

  #isDeleted<Of extends object>(format: Format<Of>, place: string): boolean {
    if (!this.#writes.has(place) && !existsSync(join(this.root, place))) return false;
    const now = this.#now(format, place);
    return 'deleted' in now && now.deleted === true;
  }

  #now<Of>(format: Format<Of>, place: string): Of {
    return read(format, this.#writes.get(place)?.content ?? readFileSync(join(this.root, place), 'utf8'), () => {});
  }

  /** Makes a record with its first event, and returns its ID and folder. */
  record(kind: 'tasks', text: formats.Task, first: TaskEvent, id?: string): { id: string; place: string };
  record(kind: 'assets', text: formats.Asset, first: AssetEvent, id?: string): { id: string; place: string };
  record(
    kind: places.Kind,
    text: formats.Task | formats.Asset,
    first: TaskEvent | AssetEvent,
    id = newId(),
  ): { id: string; place: string } {
    const place = kind === 'tasks' ? places.newTask(text.name, id, new Date()) : places.newAsset(text.name, id);
    const format: Format<formats.Task | formats.Asset> = kind === 'tasks' ? formats.task : formats.asset;
    this.add(format, places.textOf(kind, place), text);
    this.happened(kind, place, first);
    return { id, place };
  }

  /** Says that a folder has the files of an asset. */
  own(folder: string, asset: string): void {
    this.add(formats.marker, `${folder}/${places.MARKER}`, { asset });
    this.keep(folder, asset);
  }

  /** Says that a folder which was copied from that of an asset has the files of another one. */
  disown(folder: string, asset: string, formerly: string): void {
    this.edit(formats.marker, `${folder}/${places.MARKER}`, () => ({ asset }));
    this.keep(folder, asset, formerly);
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
      return `${now === '' ? '' : `${now.trimEnd()}${end}${end}`}${line}${end}`;
    });
  }

  /** Changes a file that isn't only glop's, or makes it. */
  #rewrite(place: string, change: (now: string | undefined) => string): void {
    const file = join(this.root, place);
    const before = existsSync(file) ? readFileSync(file) : undefined;
    const content = change(before?.toString());
    if (content !== before?.toString()) this.#writes.set(place, { place, content, before });
  }

  /** Changes a text, beginning with what it says now. What is wrong with that can be corrected here, but not left. */
  edit<Of extends object>(format: Format<Of>, place: string, change: (now: Of) => Of): void {
    const pending = this.#writes.get(place);
    const before = pending ? pending.before : readFileSync(join(this.root, place));
    const now = pending ? pending.content : String(before);
    const content = writtenApart(format, change(read(format, now, () => {})));
    if (content !== now) this.#writes.set(place, { place, content, before });
  }

  /** The moment of the last event a record has. */
  #lastOf(record: string): number {
    const folder = join(this.root, places.eventsOf(record));
    let last = 0;
    for (const file of existsSync(folder) ? readdirSync(folder) : []) {
      const at = places.eventNamed(file)?.at ?? new Date(0);
      const why = tooEarly(at);
      if (why !== undefined)
        throw new NotSaved(`Nothing was saved, because of ${places.eventsOf(record)}/${file}: ${why}`);
      last = Math.max(last, at.getTime());
    }
    return last;
  }

  /**
   * Adds an event to a record. Its name is never earlier than the last one, so a wrong clock can't put an answer before its
   * question. When that makes it wrong, the event says itself when it happened. One that happened to another record before does so too.
   */
  happened(kind: places.Kind, record: string, event: TaskEvent | AssetEvent, id = newId()): string {
    const now = Date.now();
    const at = Math.max(now, (this.#last.get(record) ?? this.#lastOf(record)) + 1);
    this.#last.set(record, at);
    const format: Format<TaskEvent | AssetEvent> = kind === 'tasks' ? taskEvent : assetEvent;
    const said = at - now < NOTICED ? event : { happened_at: new Date(now).toISOString(), ...event };
    this.make(places.eventAt(record, new Date(at), id), written(format, said));
    return id;
  }

  /** Copies a file into a folder of the project and returns its place. A different file with that name keeps it, and this one gets a number. */
  copy(source: string, folder: string): string {
    const { name, ext } = parse(source);
    const made = fingerprint(source);
    for (let n = 1; ; n += 1) {
      const place = `${folder}/${n > 1 ? `${name}-${n}` : name}${ext}`;
      const pending = this.copies.find((one) => one.place.toLowerCase() === place.toLowerCase());
      const there = pending?.source ?? join(this.root, place);
      if (!existsSync(there)) {
        this.copies.push({ place, source, sha256: made });
        return place;
      }
      if (fingerprint(there) === made) return pending?.place ?? place;
    }
  }

  /** Copies a file of one folder to the same place in another one, where nothing is yet. It has to be as it was. */
  bring(from: string, to: string, { path, sha256 }: { readonly path: string; readonly sha256: string }): void {
    this.copies.push({ place: `${to}/${path}`, source: join(this.root, from, path), sha256 });
  }

  /** Adds a file with this in it. */
  make(place: string, content: string): void {
    if (this.#writes.has(place) || existsSync(join(this.root, place))) throw new NotSaved(`${place} is there already`);
    this.#writes.set(place, { place, content, before: undefined });
  }
}
