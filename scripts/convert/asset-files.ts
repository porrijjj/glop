/** The new files of an asset. */
import { dirname } from 'node:path';
import { asset, marker, part } from '#backend/files/formats.ts';
import { writtenApart } from '#backend/files/json.ts';
import * as places from '#backend/files/places.ts';
import { asSaved, convertAsset, type OldRecordOfAsset } from './assets.ts';
import { assetDiffers } from './check.ts';
import { addEvents } from './event-files.ts';
import type { New } from './lists.ts';
import { assetId, type People, taskId } from './names.ts';
import type { OldProject } from './old.ts';

export function addAsset(
  id: string,
  old: OldRecordOfAsset,
  { tasks }: OldProject,
  people: People,
  { files, problems, notices }: New,
): void {
  const epics = [...tasks].filter(([, task]) => task.said.assets?.includes(id) ?? false).map(([epic]) => taskId(epic));
  const place = places.newRecord('assets', old.said.name, assetId(id));
  const converted = convertAsset(id, old, epics, people);
  files.set(places.textOf('assets', place), writtenApart(asset, converted.text));
  for (const [name, said] of converted.parts) files.set(places.partAt(place, name), writtenApart(part, said));
  files.set(`${dirname(old.place)}/${places.MARKER}`, writtenApart(marker, { asset: assetId(id) }));
  addEvents('assets', place, converted.events, files);
  const wrong = assetDiffers(old.said, old.reviews, asSaved(assetId(id), dirname(old.place), converted), people);
  if (wrong.length > 0) problems.push(`${old.place}: ${wrong.join(', ')} would say something else`);
  if (converted.left > 0)
    notices.push(
      `${old.place}: left out ${converted.left} earlier hand-ins, because nobody knows their files any more`,
    );
}
