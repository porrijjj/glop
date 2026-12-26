/** Makes an asset of its own out of the copied folder of another one. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Change, saysIn } from './change.ts';
import * as formats from './formats.ts';
import { newId } from './ids.ts';
import { writtenApart } from './json.ts';
import * as places from './places.ts';
import type { SavedAsset } from './read.ts';

const ANY_ID = /(?<=")[a-z0-9]{10}(?=")/gu;

/** Gives it everything the first one has, with new IDs for all that happened. */
export function copyRecord(all: Change, { place }: SavedAsset, name: string, id: string): void {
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
  const textOf = (file: string) =>
    readFileSync(join(all.root, file), 'utf8').replaceAll(ANY_ID, (one) => ids.get(one) ?? one);
  const text = places.textOf('assets', place);
  const said = saysIn(formats.asset, text, textOf(text));
  all.make(places.textOf('assets', own), writtenApart(formats.asset, { ...said, name, epics: [] }));
  for (const file of filesIn(places.partsOf(place)))
    all.make(`${places.partsOf(own)}/${file}`, textOf(`${places.partsOf(place)}/${file}`));
  for (const { file, at, now } of events)
    all.make(places.eventAt(own, at, now), textOf(`${places.eventsOf(place)}/${file}`));
}
