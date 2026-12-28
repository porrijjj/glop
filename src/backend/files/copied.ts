/** Makes an asset of its own out of the copied folder of another one. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { type Change, saysIn } from './change.ts';
import * as formats from './formats.ts';
import { newId } from './ids.ts';
import { usableText, writtenAfter } from './json.ts';
import { kinds } from './kinds.ts';
import * as places from './places.ts';
import type { SavedAsset } from './read.ts';
import type { LeftOut } from './without-wrong.ts';

/** Alone, or as the folder with the files of a comment. */
const ANY_ID = /(?<="|\bfiles\/)[a-z0-9]{10}(?=["/])/gu;

/** Gives it everything the first one has, with new IDs for all that happened. Returns what was wrong there, which it lacks. */
export function copyRecord(all: Change, { place }: SavedAsset, name: string, id: string): LeftOut[] {
  const leftOut: LeftOut[] = [];
  const leaves = (one: LeftOut) => {
    leftOut.push(one);
  };
  const own = places.newRecord('assets', name, id);
  const filesIn = (folder: string) => {
    const from = join(all.root, folder);
    return existsSync(from) ? readdirSync(from).filter((file) => file.endsWith('.json')) : [];
  };
  const events = filesIn(places.eventsOf(place)).flatMap((file) => {
    const event = places.eventNamed(file);
    return event ? [{ ...event, file, now: newId() }] : [];
  });
  const ids = new Map(events.map((event) => [event.id, event.now]));
  const newOf = (one: string) => ids.get(one) ?? one;
  const textOf = (file: string) => readFileSync(join(all.root, file), 'utf8').replaceAll(ANY_ID, newOf);
  const text = places.textOf('assets', place);
  const before = textOf(text);
  const said = saysIn(formats.asset, text, usableText(formats.asset, before, leaves) ?? before);
  all.make(
    places.textOf('assets', own),
    writtenAfter(formats.asset, said, { ...said, name, properties: { ...said.properties, epic: null } }),
  );
  for (const file of filesIn(places.partsOf(place)))
    all.make(`${places.partsOf(own)}/${file}`, textOf(`${places.partsOf(place)}/${file}`));
  for (const { file, at, now } of events) {
    const event = usableText(kinds.assets.event, textOf(`${places.eventsOf(place)}/${file}`), leaves);
    if (event !== undefined) all.make(places.eventAt(own, at, now), event);
  }
  // Those of its comments, which each of them names from the folder of the record
  const files = join(all.root, places.allFilesOf(place));
  for (const file of existsSync(files) ? readdirSync(files, { recursive: true, withFileTypes: true }) : []) {
    if (!file.isFile()) continue;
    const from = join(file.parentPath, file.name);
    const path = relative(join(all.root, place), from).replaceAll('\\', '/');
    all.bring(place, own, { path, as: path.replaceAll(ANY_ID, newOf), sha256: all.fingerprint(from) });
  }
  return leftOut;
}
