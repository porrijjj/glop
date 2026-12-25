/** What validations found, with the files that show it. */
import type { Now } from '#backend/cache/project.ts';
import { whoFrom } from '#backend/files/history.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { ListedFile, Result as Saved, Validation } from '#backend/rules/shapes.ts';
import type { Given } from '#calls/call.ts';
import type { result } from '#calls/shapes/activity.ts';
import type { Files } from './files.ts';
import type { Mentioned } from './names.ts';
import { whoIn } from './who.ts';

/** An area says what is in it, and everything it saves is JSON. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it was read from JSON
export const jsonOf = (data: object) => data as Record<string, NonNullable<Given<typeof result>['data']>>;

export type Result = Given<typeof result>;

export interface Around {
  readonly now: Now;
  readonly files: Files;
  readonly validations: readonly Validation[];
  readonly mentioned: Mentioned;
}

/** Each reference that a result names, once, with every file that is compared with it. */
function comparedIn(evidence: NonNullable<Saved['evidence']>, about: readonly ListedFile[], files: Files) {
  const groups = Map.groupBy(
    evidence.filter(({ against }) => against !== undefined),
    ({ against }) => against ?? '',
  );
  return Array.from(groups, ([path, own]) => ({
    reference: files.show(files.listed(path, [...evidence, ...about]), { isProof: true }),
    files: own.map((file) => files.show(file, { isProof: true })),
  }));
}

/** `about` are the files that the report is about. */
export function resultOf(
  saved: Saved,
  about: readonly ListedFile[],
  { now, files, validations, mentioned }: Around,
): Result {
  const { validation, outcome, finding, where, file, who, evidence = [], data } = saved;
  const compared = comparedIn(evidence, about, files);
  return {
    validation,
    name: validations.find(({ id }) => id === validation)?.name ?? validation,
    outcome,
    finding,
    ...(where !== undefined && { where }),
    ...(file !== undefined && { file: isAddress(file) ? file : files.placeOf(file) }),
    ...(who && { who: whoIn(now, whoFrom(who), mentioned) }),
    evidence: evidence.map((one) => files.show(one, { isProof: true })),
    ...(compared.length > 0 && { compared }),
    ...(data && { data: jsonOf(data) }),
  };
}
