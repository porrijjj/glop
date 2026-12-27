/** What validations found, with the files that show it. */
import type { Now } from '#backend/cache/now.ts';
import { whoFrom } from '#backend/files/who.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { ListedFile, Result as Saved, Validation } from '#backend/rules/shapes.ts';
import type { Given } from '#calls/call.ts';
import type { result } from '#calls/shapes/activity.ts';
import { shownSmall } from './cover.ts';
import type { Files } from './files.ts';
import type { Mentioned } from './names.ts';
import { whoIn } from './who.ts';

/** An extension says what is in it, and everything it saves is JSON. */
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

/** What a result is about, as the report calls it. */
function fileOf(path: string, about: readonly ListedFile[], { now, files }: Around): NonNullable<Result['file']> {
  const own = files.listed(path, about);
  const place = isAddress(path) ? path : files.placeOf(path);
  const { name } = shownSmall(now, { path: place, ...(own.name !== undefined && { name: own.name }) });
  // Nobody knows what a file was when only its path is known
  const state =
    'path' in own && 'sha256' in own && typeof own.sha256 === 'string' ? files.since(own.path, own.sha256) : undefined;
  return { path: place, name, ...(state && { state }) };
}

/** `about` are the files that the report is about. */
export function resultOf(saved: Saved, about: readonly ListedFile[], around: Around): Result {
  const { now, files, validations, mentioned } = around;
  const { at, validation, outcome, finding, where, file, who, evidence = [], data } = saved;
  const compared = comparedIn(evidence, about, files);
  return {
    at,
    validation,
    name: validations.find(({ id }) => id === validation)?.name ?? validation,
    outcome,
    finding,
    ...(where !== undefined && { where }),
    ...(file !== undefined && { file: fileOf(file, about, around) }),
    ...(who && { who: whoIn(now, whoFrom(who), mentioned) }),
    evidence: evidence.map((one) => files.show(one, { isProof: true })),
    ...(compared.length > 0 && { compared }),
    ...(data && { data: jsonOf(data) }),
  };
}
