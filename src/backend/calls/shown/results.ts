/** What validations found, with the files that show it. */
import type { Now } from '#backend/cache/now.ts';
import { whoFrom } from '#backend/files/who.ts';
import type { GivenStatus, ListedFile, Result as Saved, Tool, Validation } from '#backend/rules/shapes.ts';
import type { Given } from '#calls/call.ts';
import type { result, review } from '#calls/shapes/activity.ts';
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
  readonly tools: readonly Tool[];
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

/** The file that a result is about, by the name it had then. */
function fileOf(
  path: string,
  { sha256 }: Saved,
  about: readonly ListedFile[],
  { now, files }: Around,
): NonNullable<Result['file']> {
  const own = files.listed(path, about);
  const place = files.placeOf(path);
  const { name } = shownSmall(now, { path: place, ...(own.name !== undefined && { name: own.name }) });
  // Nobody knows what a file was when only its path is known
  const state = sha256 === undefined ? undefined : files.since(path, sha256);
  return { path: place, name, ...(state && { state }) };
}

/** What a reviewer overrode. An extension can stop having a validation. */
export const overriddenIn = (
  { overridden = {} }: { readonly overridden?: GivenStatus['overridden'] | undefined },
  { validations }: Pick<Around, 'validations'>,
): Pick<Given<typeof review>, 'overridden'> => {
  const all = Object.entries(overridden).map(([validation, reason]) => {
    const name = validations.find(({ id }) => id === validation)?.name ?? validation;
    return { validation, name, reason };
  });
  return all.length > 0 ? { overridden: all } : {};
};

/** `about` are the files that it could be about. */
export function resultOf(saved: Saved, about: readonly ListedFile[], around: Around): Result {
  const { now, files, validations, tools, mentioned } = around;
  const { at, validation, outcome, finding, where, file, who, tool, evidence = [], data } = saved;
  const compared = comparedIn(evidence, about, files);
  return {
    at,
    validation,
    name: validations.find(({ id }) => id === validation)?.name ?? validation,
    outcome,
    finding,
    ...(where !== undefined && { where }),
    ...(file !== undefined && { file: fileOf(file, saved, about, around) }),
    ...(who && { who: whoIn(now, whoFrom(who), mentioned) }),
    ...(tool && {
      tool: {
        name: tools.find(({ id }) => id === tool.id)?.name ?? tool.id,
        ...('version' in tool && { version: tool.version }),
      },
    }),
    evidence: evidence.map((one) => files.show(one, { isProof: true })),
    ...(compared.length > 0 && { compared }),
    ...(data && { data: jsonOf(data) }),
  };
}
