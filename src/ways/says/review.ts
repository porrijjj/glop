/** What reviewers said about a step, and what they saw. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import { BRIEF, type Cut, shortOf } from './cut.ts';
import { overriddenLines, resultLine } from './event.ts';
import { dayOf, fileIn, inside, type Words } from './words.ts';

export type Shown = Given<(typeof calls.show)['gives']>;
export type Workflow = NonNullable<Shown['workflow']>;
export type Step = Workflow['steps'][number];
export type Review = NonNullable<Step['review']>;
export type Result = Step['validations'][number]['results'][number];

export const resultsOf = ({ validations }: Step) => validations.flatMap(({ results }) => results);

/** What a review came to, such as "Done by Ann, Mar 3". */
export const outcomeOf = ({ who, at, status }: Review, words: Words): string =>
  `${words.workflowProgress(status)} by ${words.who(who)}, ${dayOf(at)}`;

/** `above` is the revision that already stands there, so a review says its own only when that is another one. */
export function reviewLines(review: Review, words: Words, above: string | undefined) {
  const { revision, who, at, status, note } = review;
  const about = revision === undefined || revision === above ? '' : ` of revision ${shortOf(revision)}`;
  const says = `Review${about} by ${words.who(who)}, ${dayOf(at)}, ${words.workflowProgress(status)}`;
  return [...(note === undefined ? says : `${says}: ${note}`).split('\n'), ...overriddenLines(review)];
}

/** The same with only the beginning of its note, up to `most` letters. */
export const shortReview = (review: Review, words: Words, above: string | undefined, cut: Cut, most: number) =>
  reviewLines(
    {
      ...review,
      ...(review.note !== undefined && { note: cut.start(review.note, most) }),
      ...(review.overridden && {
        overridden: review.overridden.map((one) => Object.assign({}, one, { reason: cut.start(one.reason, BRIEF) })),
      }),
    },
    words,
    above,
  );

/** Those that need somebody. */
export const badLines = (results: readonly Result[], words: Words, short = (finding: string) => finding) =>
  results
    .filter(({ outcome }) => outcome !== 'pass')
    .map((one) => resultLine({ ...one, finding: short(one.finding) }, words));

type File = Parameters<typeof fileIn>[0];

/** Says a folder once for all of its files, since many have the same. */
function byFolder(files: readonly File[]): string[] {
  const folders = Map.groupBy(files, ({ path }) => (path.includes('://') ? path : path.replace(/[^/]*$/u, '')));
  return Array.from(folders, ([folder, all]) =>
    folder === '' || all.length === 1
      ? all.map(fileIn).join(', ')
      : `${folder.slice(0, -1)}: ${all.map((file) => fileIn(file).slice(folder.length)).join(', ')}`,
  );
}

const evidenceLine = (files: Review['evidence']) =>
  files.length > 0 ? [`Evidence: ${byFolder(files).join('; ')}`] : [];

export const foundLines = (results: readonly Result[], words: Words) =>
  results.flatMap((one) => [...resultLine(one, words).split('\n'), ...evidenceLine(one.evidence)]);

/** All of a review, with everything its reviewer saw. */
export const judged = ({ review, results }: Step['earlier'][number], words: Words, above?: string) =>
  reviewLines(review, words, above).concat(
    [evidenceLine(review.evidence), foundLines(results, words)].flat().flatMap((line) => inside(line)),
  );

/** The files of a step, each on a line of its own, and those it only comes with. */
export const filesIn = ({
  files,
  supporting,
}: {
  readonly files: readonly File[];
  readonly supporting: readonly File[];
}) => [
  ...(files.length > 0 ? ['Files', ...files.map((file) => `  ${fileIn(file)}`)] : []),
  ...(supporting.length > 0 ? ['Supporting files', ...byFolder(supporting).map((line) => `  ${line}`)] : []),
];
