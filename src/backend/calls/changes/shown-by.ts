/** The files with which somebody shows what they saw. */
import { Refused } from '#backend/cache/refused.ts';
import type { Change } from '#backend/files/change.ts';
import { fileBelow, ownListed } from '#backend/files/from-below.ts';
import { evidenceWith, pathIn } from '#backend/files/staged-files.ts';
import { listedBy } from '#backend/rules/files.ts';
import type { StepHere } from './step-called.ts';

type Evidence = ReturnType<typeof evidenceWith> & { against?: string };

interface Shows {
  readonly evidence?: readonly string[] | undefined;
  readonly against?: string | undefined;
}

/** Whether a record lists a file, so that somebody can still find it later. */
const isListed = ({ work }: StepHere, path: string): boolean =>
  work.steps.some((step) => listedBy(step).some((file) => 'path' in file && file.path === path));

/** Each once, with what it is compared with. That one is compared with nothing itself. */
export function shownBy(own: StepHere, { evidence = [], against }: Shows, all: Change): Evidence[] {
  const { saved } = own;
  const named = new Map(evidence.map((place) => [place, evidenceWith(saved, place, all)]));
  const rows = [...new Map(Array.from(named.values(), (row) => [row.path, row])).values()];
  if (against === undefined) return rows;
  if (rows.length === 0) throw new Refused('Specify an evidence file to compare against a reference');
  const isOwn = named.has(against) || ownListed(own, against) !== undefined;
  const below = isOwn ? undefined : fileBelow(own, against);
  const other = named.get(against)?.path ?? below ?? pathIn(saved, against, all.root);
  if (below === undefined && rows.every(({ path }) => path !== other) && !isListed(own, other))
    throw new Refused(`${against} is not a file of ${saved.text.name}. Attach it first, or add it as evidence`);
  return rows.map((row) => Object.assign(row, row.path !== other && { against: other }));
}
