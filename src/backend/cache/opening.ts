/** Opens the cache of a project, and makes it again. */
import { Columns } from './columns.ts';
import { cacheOf, Database, deleteCache, isOfNoUse } from './database.ts';
import { Refused } from './refused.ts';

export interface Cache {
  readonly db: Database;
  readonly columns: Columns;
}

function opened(place: string): Cache {
  const db = new Database(place);
  try {
    return { db, columns: new Columns(db) };
  } catch (error) {
    db.close();
    throw error;
  }
}

/** Everything in the cache of a project can be made again from its files. Nobody here may have it open. */
export function renew(root: string): void {
  try {
    deleteCache(cacheOf(root));
  } catch {
    throw new Refused(
      'Glopper needs to rebuild its local cache for this project. Your files are safe. Close all Glopper instances and try again',
    );
  }
}

/** Makes it again when no Glopper of now can use it. */
export function openCache(root: string): Cache {
  try {
    return opened(cacheOf(root));
  } catch (error) {
    if (!isOfNoUse(error)) throw error;
    renew(root);
    return opened(cacheOf(root));
  }
}

const RENEWED = "Glopper's local cache was corrupted and has been rebuilt from your files. Nothing was lost; try again";
/** Says so to whoever changed something then. */
export const renewed = (): Refused => new Refused(RENEWED);
