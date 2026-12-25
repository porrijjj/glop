/** What a result and a review have in common: both are about files that somebody handed in and looked at. */
import type { Now } from '#backend/cache/now.ts';
import { lookFor } from '#backend/cache/made/on-disk.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { evidenceWith, pathIn } from '#backend/files/asset-files.ts';
import { fileProblems } from '#backend/rules/disk.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { withoutOldReports } from '#backend/rules/revision.ts';
import { type StepHere, stepCalled } from './step-called.ts';

type Evidence = ReturnType<typeof evidenceWith> & { against?: string };

const SHORT = 8;

/** What is wrong with the files of a step and of those it is built on, whatever was said about them. */
function changedFiles({ asset, today, key, saved, look }: StepHere): string[] {
  const about = new Set([key, ...(today?.below.get(key) ?? [])]);
  const steps = asset.steps.filter((step) => about.has(keyOf(step)));
  const files = withoutOldReports({ ...asset, steps }, new Map());
  return fileProblems(files, new Map(), lookFor(files, saved.folder ?? '', { look }));
}

/** The step somebody judges. Refuses it unless they looked at the files that are handed in now, and nobody changed them since. */
export function judgedStep(now: Now, takes: TakesOf<'result'> | TakesOf<'review'>) {
  const own = stepCalled(now, takes, 'judge');
  const { history, key, today, title, saved } = own;
  const judged = history.judged(key, today);
  if (!judged) throw new Refused(`Nothing is handed in for ${title} of ${saved.text.name} yet`);
  const wrong = changedFiles(own);
  if (wrong.length > 0) throw new Refused([...wrong, 'Hand in the current files first'].join('\n'));
  const revision = today?.revisions.get(key) ?? '';
  if (!revision.startsWith(takes.revision.toLowerCase()))
    throw new Refused(
      `${title}: revision ${takes.revision} does not match the current hand-in (${revision.slice(0, SHORT)}). Inspect the current files first`,
    );
  return { ...own, ...judged };
}

/**
 * The files that show what somebody saw, each once, with what it is compared with. That one is compared with nothing itself.
 */
export function shownBy(
  { saved }: StepHere,
  {
    evidence = [],
    against,
  }: { readonly evidence?: readonly string[] | undefined; readonly against?: string | undefined },
  all: Change,
): Evidence[] {
  const own = new Map(evidence.map((place) => [place, evidenceWith(saved, place, all)]));
  const rows = [...new Map(Array.from(own.values(), (row) => [row.path, row])).values()];
  if (against === undefined) return rows;
  if (rows.length === 0) throw new Refused('Only evidence can be compared against a file, so include an evidence file');
  const other = own.get(against)?.path ?? pathIn(saved, against, all.root);
  return rows.map((row) => Object.assign(row, row.path !== other && { against: other }));
}
