/**
 * The extensions that a project needs and that it can't use: those that it lists and that aren't on this computer, and those
 * that something in it, or another extension of it, names while it doesn't list them.
 */
import { PROJECT } from '#backend/files/places.ts';
import { isLostIn, readShared } from '#backend/files/read.ts';
import { byCharacter } from '#backend/rules/lists.ts';
import type { Database } from './database.ts';
import { inSql, WORK } from './item.ts';
import { Kept } from './kept.ts';
import { namedBySettings } from './named-extensions.ts';
import type { WholeSetup } from './setup.ts';
import { type Row, usedByIn } from './used-by.ts';
import { type AllInstalled, howToFix, unlistedIn, type WantedHere } from './wanted.ts';

/** How many records of each type name an extension. */
const namedByRecords = (db: Database): Row[] =>
  db.all<[string, string, number]>(
    `select named.value, items.type, count(*) from items, json_each(items.row, '$.extensions') as named
      where items.kind in ${inSql(WORK)} group by named.value, items.type`,
  );

interface Missing extends Pick<WantedHere, 'id' | 'found'> {
  /** The address that the project has for it. */
  readonly from: string | undefined;
  readonly usedBy: string | undefined;
  /** What to do about it in a terminal. */
  readonly fix: string;
}

interface Asked {
  readonly db: Database;
  readonly setup: Pick<WholeSetup, 'uses' | 'collections'>;
}
interface Naming {
  /** None while nobody can tell what the project lists, or what is on this computer. */
  readonly missing: readonly Missing[];
  /** What in the project names an extension, such as `4 stories, 1 bug`. None when nothing does. */
  readonly usedBy: (id: string) => string | undefined;
}

export function namingIn(
  { db, setup: { uses, collections } }: Asked,
  { extensions: here, whyUnknown }: AllInstalled,
): Naming {
  const shared = readShared(Kept.shared(db)).value;
  const listed = shared.project?.extensions ?? [];
  const byRecords = namedByRecords(db);
  const bySettings = [
    ...namedBySettings(shared, collections).map(([id, type]): Row => [id, type, 1]),
    ...unlistedIn(listed, { extensions: here }).map((id): Row => [id, 'extension', 1]),
  ];
  const usedBy = usedByIn({ byRecords, bySettings }, here);
  if (whyUnknown !== undefined || isLostIn(shared.lost, PROJECT)) return { missing: [], usedBy };
  const foundOf = (id: string) => here.find((one) => one.id === id);
  const isListed = (id: string) => listed.some((one) => one.id === id);
  const ids = new Set([...listed.map(({ id }) => id), ...[...byRecords, ...bySettings].map(([id]) => id)]);
  const missing = [...ids]
    .filter((id) => !uses.has(id) && !(isListed(id) && foundOf(id)))
    .toSorted(byCharacter)
    .map((id) => {
      const [found, from] = [foundOf(id), listed.find((one) => one.id === id)?.from];
      return { id, found, from, usedBy: usedBy(id), fix: howToFix(id, found !== undefined, from) };
    });
  return { missing, usedBy };
}
