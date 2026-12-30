/** What to say when nothing here goes by a name, with what nobody can read and where it could be. */
import { readShared, whyNoGuides } from '#backend/files/read.ts';
import { sentence } from '#backend/rules/type-names.ts';
import type { Database } from './database.ts';
import { Kept } from './kept.ts';
import { shutNotices } from './notices.ts';

/** `types` are those that somebody looks for, or none for all. */
export function noneFound(db: Database, called: string, types: readonly string[] = ['guide']): string {
  const why = types.includes('guide') ? whyNoGuides(readShared(Kept.shared(db)).value.lost) : undefined;
  return [`No record matching ${called}`, ...shutNotices(db), ...(why === undefined ? [] : [sentence(why)])].join('\n');
}
