/** What to ask of a sample in the project that Git put together, for the rows of the merge test. */
import { readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { addressOf } from '#backend/rules/files.ts';
import { History } from './history.ts';
import { stagedNow, taskNow } from './now.ts';
import * as samples from './sample.ts';

type Sample = samples.Sample;
/** A sample in the project that Git put together, which is looked at once for all of them. */
export type Merged = Sample & { readonly merged: samples.Project };
export const read = (sample: Merged) => samples.read(sample, sample.merged);

export function stepOf(sample: Merged, name = 'base.bake') {
  const { asset } = read(sample);
  return asset && stagedNow(asset).steps.find((one) => `${one.part ?? ''}.${one.stage}` === name);
}
export function taskOf(sample: Merged) {
  const { task: saved } = read(sample);
  return saved && taskNow(saved);
}
export const verdict = (sample: Merged) => stepOf(sample)?.report?.review?.verdict;
export const earlier = (sample: Merged) => new History(read(sample).asset?.events ?? []).earlierReviews().length;
export const folder = (sample: Merged) => read(sample).asset?.folder?.replace(sample.name, '');
export const named = (folders: string) => (sample: Merged) =>
  readdirSync(join(sample.root, folders), { recursive: true }).filter((one) =>
    basename(String(one)).includes(sample.name),
  ).length;

export const partsOf = (sample: Merged) => Array.from(read(sample).asset?.parts.values() ?? [], ({ name }) => name);

/** What there is to say about the first part after somebody handed in again. */
export const goneOn = (sample: Merged) => [
  verdict(sample),
  stepOf(sample)?.files?.map(addressOf),
  new History(read(sample).asset?.events).problems('base.bake'),
];
