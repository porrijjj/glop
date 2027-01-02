/** Everything a question can be answered from. */
import { type Folders, foldersFor } from '#backend/files/folders.ts';
import type { Columns } from './columns.ts';
import type { Database } from './database.ts';
import { Everything } from './everything.ts';
import { type From, type Installed, typesFor, linkTypesFor } from './from.ts';
import { Items } from './items.ts';
import { Lists } from './lists.ts';
import { saidNotices, shutIn, shutNotices, unreadNotices, wrongTypes } from './notices.ts';
import { Pictures } from './pictures.ts';
import { type WholeSetup, setupIn } from './setup.ts';

type Notices = ReturnType<typeof saidNotices>;

/** Everything as it is in one version. */
export interface Now {
  /** What the project is called in addresses. */
  readonly id: string;
  readonly version: string;
  readonly db: Database;
  /** The types of files that the project has. */
  readonly types: From['types'];
  /** The types of links that it has. */
  readonly linkTypes: ReturnType<typeof linkTypesFor>;
  /** The IDs of those that can't be used, so the page shows no file of them. */
  readonly wrongTypes: ReadonlySet<string>;
  /** What a sentence says to whoever asks here, which is the page or a command. */
  readonly say: (said: Notices[number]) => string;
  readonly setup: WholeSetup;
  readonly all: Everything;
  readonly lists: Lists;
  readonly items: Items;
  /** What is in a file that a record lists. None when it isn't there. */
  readonly look: Items['look'];
  /** Every other record that one goes by. */
  readonly others: Items['others'];
  /** The small ones of files, which the page draws. */
  readonly previews: Pictures;
  /** Those that websites have for links. */
  readonly fromWebsites: Pictures;
  /** Those of the extensions. */
  readonly folders: Folders;
  /** What somebody has to correct, one sentence each. */
  readonly notices: Readonly<Notices>;
  /** Those of them about what nobody could look into. */
  readonly shutNotices: readonly string[];
  /** What nobody could look into, so nothing can be saved there. */
  readonly shut: ReturnType<typeof shutIn>;
}

interface Named {
  readonly id: string;
  readonly root: string;
  readonly say: Now['say'];
}

/** What was taken in last, which is `version`. */
export function nowOf(version: string, columns: Columns, installed: Installed, { id, root, say }: Named): Now {
  const { db } = columns;
  columns.refresh();
  const setup = setupIn(db, installed);
  const all = new Everything(columns, setup);
  const items = new Items(db);
  const wrong = wrongTypes(db);
  const notices = [...saidNotices(db), ...unreadNotices(db), ...wrong.flatMap(({ why }) => why), ...all.notices];
  return {
    id,
    version,
    db,
    say,
    previews: new Pictures(root, 'previews'),
    fromWebsites: new Pictures(root, 'websites'),
    folders: foldersFor(installed, root),
    setup,
    types: typesFor(installed, setup),
    linkTypes: linkTypesFor(installed, setup),
    wrongTypes: new Set(wrong.map(({ type }) => type)),
    all,
    lists: new Lists(all),
    items,
    look: items.look,
    others: items.others,
    notices,
    shutNotices: shutNotices(db),
    shut: shutIn(db),
  };
}
