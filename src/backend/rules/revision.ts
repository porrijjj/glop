/** What a review is about. A change to anything in a revision makes every review of an earlier one count no longer. */
import { createHash } from 'node:crypto';
import { handedIn, withoutLinks } from './files.ts';
import { byCharacter } from './lists.ts';
import { keyOf, type Plan } from './plan.ts';
import type { StagedWork, ListedFile, Step } from './shapes.ts';

const fingerprint = (lines: readonly string[]) => createHash('sha256').update(lines.join('\n')).digest('hex');

/** JSON with a space after each comma and colon, and with keys in order, so the same words always come out the same. */
function written(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(written).join(', ')}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  const rows = Object.entries(value).toSorted(([a], [b]) => byCharacter(a, b));
  return `{${rows.map(([key, row]) => `${JSON.stringify(key)}: ${written(row)}`).join(', ')}}`;
}

/**
 * What a file is, with what is recorded about where it came from, but not what it is called, so a renamed file stays
 * approved. A link has its address and name instead of its contents.
 */
function lineOf(file: ListedFile & { readonly sha256?: string }): string {
  const { name, sources, tools, properties } = file;
  const isLink = 'link' in file;
  const said = Object.entries({ ...(isLink && { name }), sources, tools, properties }).filter(
    ([, value]) => value !== undefined,
  );
  const what = isLink ? file.link : (file.sha256 ?? '');
  return said.length > 0 ? `${what} ${written(Object.fromEntries(said))}` : what;
}

/** Whether two are the same file, whatever they are called. */
export const isSameFile = (one: ListedFile, other: ListedFile): boolean => lineOf(one) === lineOf(other);

/** One line for each file a step hands in. A main file that becomes an attachment changes its line. The step's note is a line too. */
const linesOf = ({ files = [], attachments = [], note }: Pick<Step, 'files' | 'attachments' | 'note'>) => [
  ...files.map(lineOf).toSorted(byCharacter),
  ...attachments.map((file) => `attachment ${lineOf(file)}`).toSorted(byCharacter),
  ...(note === undefined ? [] : [`note ${JSON.stringify(note)}`]),
];

/** What a step hands in, without the steps before it. */
export const contentOf = (step: Pick<Step, 'files' | 'attachments' | 'note'>): string => fingerprint(linesOf(step));

/** The revision of every step. It covers everything the step waits for too, so a change there reopens it. */
export function revisionsOf({ steps, waits, order }: Plan): ReadonlyMap<string, string> {
  const revisions = new Map<string, string>();
  for (const key of order) {
    const step = steps.get(key);
    const before = (waits.get(key) ?? []).map((other) => `${other} ${revisions.get(other) ?? ''}`);
    if (step) revisions.set(key, fingerprint([...linesOf(step), ...before]));
  }
  return revisions;
}

/** Every step that each one is built on, also through others. */
export function belowOf({ waits, order }: Plan): ReadonlyMap<string, readonly string[]> {
  const below = new Map<string, readonly string[]>();
  for (const key of order) {
    const next = waits.get(key) ?? [];
    below.set(key, [...new Set([...next, ...next.flatMap((other) => below.get(other) ?? [])])]);
  }
  return below;
}

/** The files each step can be compared with: its own, and those of every step it is built on. */
export function reachOf(plan: Plan): ReadonlyMap<string, ReadonlySet<string>> {
  const filesOf = (key: string) => {
    const step = plan.steps.get(key);
    return step ? withoutLinks(handedIn(step)).map(({ path }) => path) : [];
  };
  return new Map(Array.from(belowOf(plan), ([key, below]) => [key, new Set([key, ...below].flatMap(filesOf))]));
}

/** What was said about a step, as long as it is about its files as they are now. */
export const currentReport = ({ report }: Step, revision: string) =>
  report?.revision === revision ? report : undefined;

/** The record without its reports about earlier files. Those count for nothing, so nothing in them can be wrong. */
export const withoutOldReports = <T extends Pick<StagedWork, 'steps'>>(
  work: T,
  revisions: ReadonlyMap<string, string>,
): T => ({
  ...work,
  steps: work.steps.map((step) => {
    const { report, ...rest } = step;
    return report && report.revision !== revisions.get(keyOf(step)) ? rest : step;
  }),
});
