/** The new files of an asset. */
import { dirname } from 'node:path';
import { asset, marker, part } from '#backend/files/formats.ts';
import { writtenApart } from '#backend/files/json.ts';
import * as places from '#backend/files/places.ts';
import type { AssetType } from '#backend/rules/shapes.ts';
import { convertAsset } from './assets.ts';
import { addEvents } from './event-files.ts';
import type { New } from './lists.ts';
import { assetId, type People, taskId } from './names.ts';
import type { EarlierReview, OldAsset, OldProject, OldRecordOfAsset } from './old.ts';

/** What no command ever writes, and the new files have no place for. */
function neverWritten({ steps }: OldAsset, reviews: readonly EarlierReview[]): string[] {
  const now = steps.flatMap(({ part: of, stage, report }) =>
    report ? [{ step: of === undefined ? stage : `${of}.${stage}`, report }] : [],
  );
  return [...now, ...reviews].flatMap(({ step: at, report }) => {
    if (report.results.length === 0 && !report.review)
      return [`the report of ${at} says nothing, so remove \`report\` from this step`];
    const abouts = report.results.map(({ validation, file, where }) =>
      [validation, file, where].filter((one) => one !== undefined).join(', '),
    );
    const twice = [...new Set(abouts.filter((one, n) => abouts.indexOf(one) !== n))];
    const without = (report.review?.validations ?? []).filter(
      (id) => !report.results.some((result) => result.validation === id),
    );
    return twice
      .map((one) => `the report of ${at} has several results for ${one}, so keep only the one that counts`)
      .concat(
        without.map(
          (one) => `the review of ${at} lists ${one}, which has no result there, so remove it from the review`,
        ),
      );
  });
}

interface Around {
  readonly project: OldProject;
  readonly people: People;
  readonly made: New;
}

export function addAsset(
  id: string,
  old: OldRecordOfAsset,
  type: AssetType,
  { project: { tasks }, people, made: { files, problems, notices } }: Around,
): void {
  const never = neverWritten(old.said, old.reviews);
  if (never.length > 0) {
    problems.push(...never.map((one) => `${old.place}: ${one}`));
    return;
  }
  const epics = [...tasks].filter(([, task]) => task.said.assets?.includes(id) ?? false).map(([epic]) => taskId(epic));
  const converted = convertAsset(id, old, type, { epics, people });
  const place = places.newRecord('assets', old.said.name, assetId(id));
  files.set(places.textOf('assets', place), writtenApart(asset, converted.text));
  for (const [name, said] of converted.parts) files.set(places.partAt(place, name), writtenApart(part, said));
  files.set(`${dirname(old.place)}/${places.MARKER}`, writtenApart(marker, { asset: assetId(id) }));
  addEvents('assets', place, converted.events, files);
  if (converted.left > 0)
    notices.push(
      `${old.place}: left out earlier hand-ins whose files or maker nobody knows any more: ${converted.left}`,
    );
}
