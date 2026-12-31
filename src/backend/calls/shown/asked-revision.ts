/** Which revision of a step somebody asks for, and what was found about it. */
import { Refused } from '#backend/cache/refused.ts';
import { idsOf, toUse } from '#backend/rules/lists.ts';
import { revisionOf } from '#backend/rules/revision.ts';
import { hasAny, resultsAbout } from '#backend/rules/step.ts';
import type { earlierFilesOf } from './earlier-files.ts';
import type { Hidden } from './first-look.ts';
import { isReview, type Reviews } from './reviews.ts';
import type { StagedHere } from './saved.ts';

/** As many letters of a revision as people read. */
const SHORT = 8;

/** All letters of the revision that somebody asks for: of the files the step has, or of any that it had a status for. */
export function revisionAsked({ steps, history }: StagedHere, key: string, called: string): string {
  const now = steps.get(key);
  const before = history.statuses(key).toReversed();
  const all = [
    now && hasAny(now.step) ? now.revision : [],
    ...before.map(({ given }) => (given ? revisionOf(given) : [])),
  ];
  const known = [...new Set(all.flat())];
  const found = known.find((one) => one.startsWith(called.toLowerCase()));
  if (found !== undefined) return found;
  throw new Refused(`Unknown revision ${called}${toUse(known.map((one) => one.slice(0, SHORT)))}`);
}

/** Its reviews, the newest first, and the results that none of them knew of. Nothing here is about other files. */
export function foundAbout({ steps, history }: StagedHere, key: string, revision: string) {
  const step = history.step(key);
  const { results = [] } = step;
  const statuses = history.statuses(key);
  const all = [steps.get(key)?.given, ...statuses.map(({ given }) => given), ...results.map(({ about }) => about)];
  const own = all.flatMap((given) => (given && revisionOf(given) === revision ? given : []));
  const reviews = statuses
    .filter(isReview)
    .filter(({ given }) => given !== undefined && revisionOf(given) === revision);
  const seen = new Set(reviews.flatMap((one) => one.results ?? []));
  const about = new Map(own.flatMap((given) => resultsAbout(step, given)).map((one) => [one.id, one]));
  return { reviews: reviews.toReversed(), results: [...about.values()].filter(({ id }) => !seen.has(id)) };
}

/** The same for whoever asks. */
export function shownAbout(own: StagedHere, key: string, revision: string, from: Reviews) {
  const { results, reviews } = foundAbout(own, key, revision);
  return { results: from.results(results), reviews: reviews.map((one) => from.judged(key, one)) };
}

/** Only what is hidden about one revision of a step. */
export function hiddenAbout(
  { notes, results }: Hidden,
  own: StagedHere,
  key: string,
  { revision, earlierFiles }: { readonly revision: string; readonly earlierFiles: ReturnType<typeof earlierFilesOf> },
): Hidden {
  const before = earlierFiles.find((one) => one.revision === revision);
  const isNow = own.steps.get(key)?.revision === revision;
  const last = isNow ? own.history.statuses(key).findLast(({ kind }) => kind === undefined) : undefined;
  const { id } = before ?? last ?? {};
  const about = foundAbout(own, key, revision).results.filter((one) => results.has(one.id));
  return {
    notes: new Set(id !== undefined && notes.has(id) ? [id] : []),
    results: new Set(idsOf(about)),
    comments: [],
  };
}
