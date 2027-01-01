/** Says what in a project names an extension, in words such as `4 stories, 12 bugs`. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import { byCharacter } from '#backend/rules/lists.ts';
import { nameOf, recordsOf } from '#backend/rules/type-names.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
import { workTypes } from '#backend/rules/work.ts';

export type Row = readonly [extension: string, type: string, count: number];

/** What one and several of something are called. */
type Called = readonly [one: string, many: string];

/** What names it in the settings of the project, in this order. */
const IN_SETTINGS: ReadonlyMap<string, Called> = new Map([
  ['extension', ['extension', 'extensions']],
  ['page', ['page', 'pages']],
  ['tab', ['tab', 'tabs']],
  ['property', ['property', 'properties']],
]);
const OF_GLOPPER: ReadonlyMap<string, Called> = new Map(
  workTypes.toSorted(byCharacter).map((type) => [type, [nameOf(type), recordsOf(type)]]),
);
/** Nobody knows what the types of an extension are called that isn't here. */
const OTHER: Called = ['record', 'records'];

const calledBy = (here: readonly InstalledExtension[]): ReadonlyMap<string, Called> =>
  new Map(
    here.flatMap(({ id, forWork }) =>
      (forWork?.types ?? []).flatMap((type): [string, Called][] =>
        type.of === undefined ? [[wholeId(id, type.id), [type.name.toLowerCase(), type.many.toLowerCase()]]] : [],
      ),
    ),
  );

/** Such as `4 stories, 12 bugs`. None when there are none. */
function counted(rows: readonly Row[], names: ReadonlyMap<string, Called>): string | undefined {
  const all = new Map<Called, number>(Array.from(names.values(), (called) => [called, 0])); // in this order
  for (const [, type, count] of rows) {
    const called = names.get(type) ?? OTHER;
    all.set(called, (all.get(called) ?? 0) + count);
  }
  const some = [...all].filter(([, count]) => count > 0);
  return some.map(([[one, many], count]) => `${count} ${count === 1 ? one : many}`).join(', ') || undefined;
}

/** What records do comes before what only the settings of the project do. None when nothing names it. */
export function usedByIn(
  { byRecords, bySettings }: { readonly byRecords: readonly Row[]; readonly bySettings: readonly Row[] },
  here: readonly InstalledExtension[],
) {
  const names = new Map([...OF_GLOPPER, ...calledBy(here)]);
  return (id: string): string | undefined => {
    const its = (rows: readonly Row[]) => rows.filter(([one]) => one === id);
    return counted(its(byRecords), names) ?? counted(its(bySettings), IN_SETTINGS);
  };
}
