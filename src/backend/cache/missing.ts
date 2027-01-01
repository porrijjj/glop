/**
 * The extensions that a project needs and that it can't use: those that it lists and that aren't on this computer, and those
 * that something in it, or another extension of it, names while it doesn't list them.
 */
import { PROJECT } from '#backend/files/places.ts';
import { isLostIn, readShared } from '#backend/files/read.ts';
import { byCharacter } from '#backend/rules/lists.ts';
import { workTypes } from '#backend/rules/work.ts';
import type { Database } from './database.ts';
import { inSql, kindOfWork, WORK } from './item.ts';
import { Kept } from './kept.ts';
import { namedBySettings } from './named-extensions.ts';
import type { WholeSetup } from './setup.ts';
import { type AllInstalled, howToFix, unlistedIn, type WantedHere } from './wanted.ts';

type Row = readonly [extension: string, type: string, count: number];

/** How many records of each type name an extension. */
const namedByRecords = (db: Database): Row[] =>
  db.all<[string, string, number]>(
    `select named.value, items.type, count(*) from items, json_each(items.row, '$.extensions') as named
      where items.kind in ${inSql(WORK)} group by named.value, items.type`,
  );

/** What names it. What records do comes before what only the settings of the project do. Nobody knows what several of its own types are called. */
const OTHER = 'record';
const TYPES = [
  [...workTypes.toSorted(byCharacter), OTHER],
  ['extension', 'page', 'tab', 'property'],
];
const MANY: Readonly<Record<string, string>> = { property: 'properties' };
const counted = (type: string, count: number) => `${count} ${count === 1 ? type : (MANY[type] ?? `${type}s`)}`;

/** What names an extension, such as `4 stories, 1 bug`. None when nothing does. */
function usedBy(id: string, rows: readonly Row[]): string | undefined {
  const countOf = (type: string) =>
    rows.reduce(
      (sum, [extension, one, count]) =>
        extension === id && (kindOfWork(one) === 'brought' ? OTHER : one) === type ? sum + count : sum,
      0,
    );
  const all = TYPES.map((types) =>
    types.flatMap((type) => {
      const count = countOf(type);
      return count === 0 ? [] : counted(type, count);
    }),
  );
  return all.find((one) => one.length > 0)?.join(', ');
}

export interface Missing extends Pick<WantedHere, 'id' | 'found'> {
  /** The address that the project has for it. */
  readonly from: string | undefined;
  readonly usedBy: string | undefined;
  /** What to do about it in a terminal. */
  readonly fix: string;
}

interface Asked {
  readonly db: Database;
  readonly setup: Pick<WholeSetup, 'uses'>;
}

/** None while nobody can tell what the project lists, or what is on this computer. */
export function missingIn({ db, setup: { uses } }: Asked, { extensions: here, whyUnknown }: AllInstalled): Missing[] {
  const shared = readShared(Kept.shared(db)).value;
  if (whyUnknown !== undefined || isLostIn(shared.lost, PROJECT)) return [];
  const listed = shared.project?.extensions ?? [];
  const rows = [
    ...namedByRecords(db),
    ...namedBySettings(shared).map(([id, type]): Row => [id, type, 1]),
    ...unlistedIn(listed, { extensions: here }).map((id): Row => [id, 'extension', 1]),
  ];
  const foundOf = (id: string) => here.find((one) => one.id === id);
  const isListed = (id: string) => listed.some((one) => one.id === id);
  const ids = new Set([...listed.map(({ id }) => id), ...rows.map(([id]) => id)]);
  return [...ids]
    .filter((id) => !uses.has(id) && !(isListed(id) && foundOf(id)))
    .toSorted(byCharacter)
    .map((id) => {
      const [found, from] = [foundOf(id), listed.find((one) => one.id === id)?.from];
      return { id, found, from, usedBy: usedBy(id, rows), fix: howToFix(id, found !== undefined, from) };
    });
}
