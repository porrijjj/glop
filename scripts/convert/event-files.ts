import { assetEvent, taskEvent, type AssetEvent, type TaskEvent } from '#backend/files/events.ts';
import { written } from '#backend/files/json.ts';
import * as places from '#backend/files/places.ts';
import type { Happened } from '#backend/files/read.ts';

export function addEvents<Event extends TaskEvent | AssetEvent>(
  kind: places.Kind,
  place: string,
  events: readonly Happened<Event>[],
  files: Map<string, string>,
): void {
  for (const { id, at, ...event } of events) {
    const file = places.eventAt(place, at, id);
    if (files.has(file)) throw new Error(`${file} would be written twice`);
    files.set(file, written<unknown>(kind === 'tasks' ? taskEvent : assetEvent, event));
  }
}
