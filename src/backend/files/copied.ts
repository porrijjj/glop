/** Makes a record of its own out of the copied folder of another one. */
import type { Change } from './change.ts';
import { saysIn } from './says.ts';
import { stagedEvent } from './events.ts';
import * as formats from './formats.ts';
import { usableText, writtenAfter } from './json.ts';
import * as places from './places.ts';
import type { SavedStaged } from './read.ts';
import type { LeftOut } from './without-wrong.ts';
import { refusedIn } from './write.ts';

/** Alone, or as the folder with the files of a comment. */
const ANY_ID = /(?<="|\bfiles\/)[a-z0-9]{10}(?=["/])/gu;

/** What a copy begins with. */
interface Copy {
  readonly name: string;
  readonly id: string;
  /** The properties that it has no value for yet. */
  readonly without: readonly string[];
}

/** Gives it everything the first one has, with new IDs for all that happened. Returns what was wrong there, which it lacks. */
export function copyRecord(all: Change, { place, type }: SavedStaged, { name, id, without }: Copy): LeftOut[] {
  const leftOut: LeftOut[] = [];
  const leaves = (one: LeftOut) => {
    leftOut.push(one);
  };
  const own = places.newRecord(name, id);
  const filesIn = (folder: string) => all.names(folder).filter((file) => file.endsWith('.json'));
  const events = filesIn(places.eventsOf(place)).flatMap((file) => {
    const event = places.eventNamed(file);
    return event ? [{ ...event, file, now: all.newId() }] : [];
  });
  const ids = new Map(events.map((event) => [event.id, event.now]));
  const newOf = (one: string) => ids.get(one) ?? one;
  const textOf = (file: string) => all.text(file).replaceAll(ANY_ID, newOf);
  const text = places.textOf(place);
  const before = textOf(text);
  const format = formats.staged(type);
  const said = saysIn(format, text, usableText(format, before, leaves) ?? before);
  const properties = Object.fromEntries(
    Object.entries(said.properties).map(([one, value]) => [one, without.includes(one) ? null : value]),
  );
  all.make(places.textOf(own), writtenAfter(format, said, { ...said, name, properties }));
  for (const file of filesIn(places.partsOf(place)))
    all.make(`${places.partsOf(own)}/${file}`, textOf(`${places.partsOf(place)}/${file}`));
  for (const { file, at, now } of events) {
    const event = usableText(stagedEvent, textOf(`${places.eventsOf(place)}/${file}`), leaves);
    if (event !== undefined) all.make(places.eventAt(own, at, now), event);
  }
  // Those of its comments, which each of them names from the folder of the record
  const { files = new Map<string, unknown>(), shut = [] } = all.known.found(places.allFilesOf(place)) ?? {};
  for (const [folder, code] of shut) throw refusedIn(folder, code);
  for (const file of files.keys()) {
    const path = file.slice(place.length + 1);
    const sha256 = all.fingerprint(file);
    all.bring(place, own, { path, as: path.replaceAll(ANY_ID, newOf), sha256 });
  }
  return leftOut;
}
