/** The files that a step had before, and what was said about them: one line for each revision, or all of one. */
import { commandFor, shortOf } from './cut.ts';
import { foundLines, judged, filesIn, outcomeOf, type Shown, type Step } from './review.ts';
import { nameOf } from './step-names.ts';
import type { About } from './steps.ts';
import { count, dayOf, inside, type Words } from './words.ts';

type Files = NonNullable<Shown['earlierFiles']>[number];
type Reviewed = Step['earlier'][number];

const headOf = ({ revision = '', who, at }: Files, words: Words) =>
  `${shortOf(revision)}${who ? ` by ${words.who(who)}` : ''}, ${dayOf(at)}`;

/** `newest` stands in full above, and so does the review that the step has now. */
export function revisionLines(step: Step, about: About, newest: Reviewed | undefined): string[] {
  const { earlierFiles = [], words } = about;
  const { revision: now, earlier } = step;
  const before = earlier.map(({ review }) => review);
  const outcomesOf = (revision: string | undefined, all = before) =>
    all.filter((review) => review.revision === revision).map((review) => outcomeOf(review, words));
  const known = new Set([now, ...earlierFiles.map(({ revision }) => revision)]);
  const others = new Set(before.flatMap(({ revision }) => (known.has(revision) ? [] : (revision ?? []))));
  const again = now === undefined ? [] : outcomesOf(now);
  const lines = [
    ...(now !== undefined && again.length > 0 ? [`${shortOf(now)} (current files): ${again.join('; ')}`] : []),
    ...earlierFiles.map((one) => {
      const reviews = outcomesOf(one.revision, step.review ? [step.review, ...before] : before);
      const files = count(one.files.length + one.supporting.length, 'file');
      return `${headOf(one, words)}, ${files}: ${reviews.length > 0 ? reviews.join('; ') : 'not reviewed'}`;
    }),
    ...Array.from(others, (revision) => `${shortOf(revision)}: ${outcomesOf(revision).join('; ')}`),
  ];
  // Nobody can ask for one that says no revision, so it is all here
  const unnamed = earlier
    .filter((one) => one !== newest && one.review.revision === undefined)
    .flatMap((one) => judged(one, words));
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
export function revisionText(shown: Shown, words: Words): string[] {
  const { workflow, step: asked, revision, found, earlierFiles = [] } = shown;
  const step = workflow?.steps.find(({ id }) => id === asked);
  if (!workflow || !step || !found || revision === undefined) return [];
  const isNow = step.revision === revision;
  const before = earlierFiles.find((one) => one.revision === revision);
  const { files, supporting, note } = before ?? (isNow ? step : { files: [], supporting: [], note: undefined });
  const results = foundLines(found.results, words).flatMap((line) => inside(line));
  return [
    `${nameOf(step, workflow, words)}, revision ${before ? headOf(before, words) : shortOf(revision)}${isNow ? ' (current files)' : ''}`,
    ...[
      ...filesIn({ files, supporting }),
      ...(note === undefined ? [] : [`Note: ${note}`]),
      ...(results.length > 0 ? ['Results', ...results] : []),
      ...found.reviews.flatMap((one) => judged(one, words, revision)),
    ].flatMap((line) => inside(line)),
  ];
}
