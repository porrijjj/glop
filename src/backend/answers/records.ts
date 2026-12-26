/** Asks what records come to together, and says it in the words of the answer sheet. */
import { calculate, openWork, type Row } from '#backend/rules/calculated.ts';
import { byCharacter } from '#backend/rules/lists.ts';
import { nest, type Parents } from '#backend/rules/nesting.ts';

interface UnderQuestion {
  /** The type and name of every record, by its link. The type is null while its file can't be read. */
  readonly known: Readonly<Record<string, readonly [string | null, string]>>;
  readonly files: Readonly<Record<string, Readonly<Record<string, string | readonly string[]>>>>;
}

export function askUnder({ known, files }: UnderQuestion) {
  const records = Object.entries(known).map(
    ([link, [type, name]]) => [link, type === null ? { name } : { type, name }] as const,
  );
  const { under, refused } = nest(new Map(records), new Map(Object.entries(files)));
  // Python goes through the fields of a file in any order
  const sorted = Array.from(refused, ([link, problems]) => [link, problems.toSorted(byCharacter)] as const);
  return { under: Object.fromEntries(under), refused: Object.fromEntries(sorted) };
}

/** The sheet says `status` for the workflow progress of a step. */
type Held = { readonly status?: string; readonly resolved?: boolean };

interface CalculatedQuestion {
  readonly rows: Readonly<
    Record<string, Omit<Row, 'id' | 'detail'> & { readonly detail?: Readonly<Record<string, readonly Held[]>> }>
  >;
  readonly under: Readonly<Record<string, Parents>>;
}

const detailOf = (detail: Readonly<Record<string, readonly Held[]>>) =>
  Object.fromEntries(
    Object.entries(detail).map(([what, held]) => [
      what,
      held.map(({ status, resolved }) => ({
        ...(status !== undefined && { workflow: status }),
        ...(resolved !== undefined && { resolved }),
      })),
    ]),
  );

export function askCalculated({ rows, under }: CalculatedQuestion) {
  const all = new Map(
    Object.entries(rows).map(([link, row]) => [
      link,
      Object.assign({ id: link.replace(/^.*\//u, '') }, row, { detail: detailOf(row.detail ?? {}) }),
    ]),
  );
  const above = new Map(Object.entries(under));
  const works = openWork(all, above);
  return Object.fromEntries(
    Array.from(calculate(all, above), ([link, { 'user-status': status, ...row }]) => [
      link,
      all.get(link)?.type === 'user' ? { ...row, status, works: works.get(link) ?? [] } : row,
    ]),
  );
}
