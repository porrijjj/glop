/** Whether the files an asset lists are the ones it was recorded with. */
import { evidenceOf, handedIn, withoutLinks } from './files.ts';
import { licenseCopies } from './info.ts';
import { keyOf } from './plan.ts';
import { withoutOldReports } from './revision.ts';
import type { Asset, Result } from './shapes.ts';

/** What is known about a file that is there. */
export interface Found {
  readonly sha256: string;
  /** What `sha256` would be with each way to end a line. None for a file that isn't text. */
  readonly lineEndings: readonly string[];
  /** How large it is. Only while Git LFS hasn't downloaded it, and then `sha256` is still that of the file itself. */
  readonly toDownload?: number;
}

type Here = ReadonlyMap<string, Found>;

/** That a file is gone, or says something else than when it was recorded. Nothing when only Git changed how its lines end. */
function lostIn({ path, sha256 }: { readonly path: string; readonly sha256: string }, found: Here): string[] {
  const file = found.get(path);
  if (!file) return [`missing file ${path}`];
  return file.sha256 === sha256 || file.lineEndings.includes(sha256)
    ? []
    : [`${path} does not match the recorded revision`];
}

/** The evidence of these results that no longer shows what somebody saw. */
export const lostEvidence = (results: readonly Result[], found: Here): string[] => [
  ...new Set(withoutLinks(results.flatMap(({ evidence = [] }) => evidence)).flatMap((file) => lostIn(file, found))),
];

/** `revisions` are those of its files as they are now, since nobody misses the evidence for earlier ones. */
export const fileProblems = (asset: Asset, revisions: ReadonlyMap<string, string>, found: Here): string[] =>
  withoutOldReports(asset, revisions).steps.flatMap((step) => {
    const key = keyOf(step);
    const files = [...handedIn(step), ...evidenceOf(step)];
    const problems = withoutLinks(files).flatMap((file) => {
      const { path, sha256 } = file;
      const now = found.get(path);
      // Git can change them on the way
      if (now && now.sha256 !== sha256 && now.lineEndings.includes(sha256))
        return `only the line endings of ${path} changed. Add -text for its folder in .gitattributes, then restore the file from Git.`;
      return lostIn(file, found);
    });
    const copies = files.flatMap(licenseCopies).filter((path) => !found.has(path));
    return [...problems, ...copies.map((path) => `missing file ${path}`)].map((problem) => `${key}: ${problem}`);
  });
