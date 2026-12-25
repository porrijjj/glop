/** Every file that a record or its history lists, also those that decide nothing about it now. */
import type { AssetEvent, TaskEvent } from '#backend/files/events.ts';
import { addressOf, asFile, isAddress } from '#backend/rules/files.ts';
import { licenseCopies } from '#backend/rules/info.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { placeIn } from './on-disk.ts';

function filesOf(event: AssetEvent | TaskEvent): readonly ListedFile[] {
  if (event.what === 'commented' || event.what === 'live') return event.files ?? [];
  if (event.what === 'handed in') return [...event.files, ...(event.attachments ?? [])];
  if (event.what === 'validated' || event.what === 'reviewed') return event.evidence ?? [];
  return [];
}

/** Where files are in the project. A link is where its address says. */
export const placesOf = (folder: string, files: readonly (ListedFile | string)[]): string[] =>
  files
    .map(asFile)
    .map(addressOf)
    .map((path) => (isAddress(path) ? path : placeIn(folder, path)));

/** Everything a record and its history list. */
export const listedIn = (
  events: readonly (AssetEvent | TaskEvent)[],
  others: readonly (ListedFile | string)[] = [],
): ListedFile[] => [...others.map(asFile), ...events.flatMap(filesOf)];

/** Where that is, with the copies of licenses. */
export function shownIn(
  folder: string,
  events: readonly (AssetEvent | TaskEvent)[],
  others: readonly (ListedFile | string)[] = [],
): string[] {
  const files = listedIn(events, others);
  return [...new Set(placesOf(folder, [...files, ...files.flatMap(licenseCopies)]))];
}
