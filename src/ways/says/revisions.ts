/** The files that a step had before, and what was said about them: one line for each revision, or all of one. */
import { commandFor, shortOf } from './cut.ts';
import { foundLines, judged, filesIn, outcomeOf, resultsOf, type Shown, type Step } from './review.ts';
import { nameOf } from './step-names.ts';
import type { About } from './steps.ts';
import { count, dayOf, inside, type Words } from './words.ts';

type Files = NonNullable<Shown['earlierFiles']>[number];
type Reviewed = Step['earlier'][number];

/** Every review that it had, the newest first. */
const allReviews = (step: Step): Reviewed[] => [
  ...(step.review ? [{ review: step.review, results: (step.since ?? step.edited)?.results ?? resultsOf(step) }] : []),
  ...step.earlier,
];

const headOf = ({ revision = '', who, at }: Files, words: Words) =>
  `${shortOf(revision)}${who ? ` by ${words.who(who)}` : ''}, ${dayOf(at)}`;

/** `newest` stands in full above. */
export function revisionLines(step: Step, about: About, newest: Reviewed | undefined): string[] {
  const { earlierFiles = [], words } = about;
  const { revision: now } = step;
  const rest = allReviews(step).filter(({ review }) => review.id !== newest?.review.id);
  const outcomesOf = (revision: string | undefined, all: readonly Reviewed[]) =>
    all.filter(({ review }) => review.revision === revision).map(({ review }) => outcomeOf(review, words));
  const known = new Set([now, ...earlierFiles.map(({ revision }) => revision)]);
  const others = new Set(rest.flatMap(({ review: { revision } }) => (known.has(revision) ? [] : (revision ?? []))));
  const again = now === undefined ? [] : outcomesOf(now, rest);
  const lines = [
    ...(now !== undefined && again.length > 0 ? [`${shortOf(now)} (current files): ${again.join('; ')}`] : []),
    ...earlierFiles.map((one) => {
      const reviews = outcomesOf(one.revision, allReviews(step));
      const files = count(one.files.length + one.supporting.length, 'file');
      return `${headOf(one, words)}, ${files}: ${reviews.length > 0 ? reviews.join('; ') : 'not reviewed'}`;
    }),
    ...Array.from(others, (revision) => `${shortOf(revision)}: ${outcomesOf(revision, rest).join('; ')}`),
  ];
  // Nobody can ask for one that says no revision, so it is all here
  const unnamed = rest.filter(({ review }) => review.revision === undefined).flatMap((one) => judged(one, words));
  return [
    ...(lines.length > 0
      ? [
          `Earlier revisions (open one: ${commandFor(about, step, 'REVISION')})`,
          ...lines.flatMap((line) => inside(line)),
        ]
      : []),
    ...(unnamed.length > 0 ? ['Other previous reviews', ...unnamed.flatMap((line) => inside(line))] : []),
  ];
}

/** All of the revision that somebody asks for. */
export function revisionText({ workflow, step: asked, revision, earlierFiles = [] }: Shown, words: Words): string[] {
  const step = workflow?.steps.find(({ id }) => id === asked);
  if (!workflow || !step || revision === undefined) return [];
  const isNow = step.revision === revision;
  const before = earlierFiles.find((one) => one.revision === revision);
  const { files, supporting, note } = before ?? (isNow ? step : { files: [], supporting: [], note: undefined });
  const results = isNow ? resultsOf(step) : [];
  const said = allReviews(step)
    .filter(({ review }) => review.revision === revision)
    // Those of the files it has now are above it already
    .map((one) => (isNow && one.review === step.review ? { review: one.review, results: [] } : one));
  return [
    `${nameOf(step, workflow, words)}, revision ${before ? headOf(before, words) : shortOf(revision)}${isNow ? ' (current files)' : ''}`,
    ...[
      ...filesIn({ files, supporting }),
      ...(note === undefined ? [] : [`Note: ${note}`]),
      ...(results.length > 0 ? ['Results', ...foundLines(results, words).flatMap((line) => inside(line))] : []),
      ...said.flatMap((one) => judged(one, words, revision)),
    ].flatMap((line) => inside(line)),
  ];
}
