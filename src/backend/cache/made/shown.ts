/** Every file that a record or its history lists, also those that decide nothing about it now. */
import type { StagedEvent, ByHandEvent } from '#backend/files/events.ts';
import { filesIn } from '#backend/files/ever.ts';
import { addressOf, asFile, isAddress } from '#backend/rules/files.ts';
import { licenseCopies } from '#backend/rules/info.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { placeIn } from './on-disk.ts';

/** Where files are in the project. A link is where its address says. */
export const placesOf = (folder: string, files: readonly (ListedFile | string)[]): string[] =>
  files
    .map(asFile)
    .map(addressOf)
    .map((path) => (isAddress(path) ? path : placeIn(folder, path)));

/** Everything a record and its history list. */
export const listedIn = (
  events: readonly (StagedEvent | ByHandEvent)[],
  others: readonly (ListedFile | string)[] = [],
): ListedFile[] => [...others.map(asFile), ...events.flatMap(filesIn)];

/** Where that is, with the copies of licenses. */
export function shownIn(
  folder: string,
  events: readonly (StagedEvent | ByHandEvent)[],
  others: readonly (ListedFile | string)[] = [],
): string[] {
  const files = listedIn(events, others);
  return [...new Set(placesOf(folder, [...files, ...files.flatMap(licenseCopies)]))];
}
