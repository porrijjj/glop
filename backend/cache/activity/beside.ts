/** The files that somebody needs to understand a report: what it is about, what that is compared with, and what all of it was made from. */
import type { History } from '#backend/files/history.ts';
import { assetNow } from '#backend/files/now.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { handedIn, withoutLinks } from '#backend/rules/files.ts';
import { pathsIn } from '#backend/rules/info.ts';
import type { ListedFile, Report, Result } from '#backend/rules/shapes.ts';

type Judged = Pick<Result, 'file' | 'evidence'>;

/** Every result and review in it. */
export const rowsIn = ({ results, review }: Pick<Report, 'results' | 'review'>): Judged[] => [
  ...results,
  ...(review ? [review] : []),
];

/** Those beside what a reviewer saw, as the asset was then. */
export const filesThen = (saved: SavedAsset, history: History, rows: readonly Judged[]): ListedFile[] =>
  filesBeside(rows, assetNow(saved, history).steps.flatMap(handedIn));

/** `all` are the files that the asset had handed in then. */
export function filesBeside(rows: readonly Judged[], all: readonly ListedFile[]): ListedFile[] {
  const known = new Map(withoutLinks(all).map((file) => [file.path, file]));
  const evidence = rows.flatMap((row) => row.evidence ?? []);
  const next = [
    ...rows.flatMap(({ file }) => file ?? []),
    ...evidence.flatMap((file) => ('against' in file && typeof file.against === 'string' ? [file.against] : [])),
    ...evidence.flatMap(pathsIn),
  ];
  const found = new Set<ListedFile>();
  for (let path = next.pop(); path !== undefined; path = next.pop()) {
    const file = known.get(path);
    if (!file || found.has(file)) continue;
    found.add(file);
    next.push(...pathsIn(file));
  }
  return [...found];
}
