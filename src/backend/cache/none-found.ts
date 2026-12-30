/** What to say when nothing here that somebody looks for goes by a name. */
import { readShared, whyNoGuides } from '#backend/files/read.ts';
import { BROUGHT } from '#backend/rules/definitions.ts';
import { eitherOf } from '#backend/rules/lists.ts';
import { aRecord, nameOf, sentence } from '#backend/rules/type-names.ts';
import type { Database } from './database.ts';
import { Kept } from './kept.ts';
import { shutNotices } from './notices.ts';

/** Why something with that name isn't what they look for, such as an epic, task, or asset. */
export function isNoneOf(name: string, types: readonly string[] = []): string {
  const all = types.map((type, i) => {
    if (type === BROUGHT) return 'other work';
    return i === 0 ? aRecord(type) : nameOf(type);
  });
  return `${name} is not ${eitherOf(all)}`;
}

/** With what nobody can read and where it could be. `types` are those that somebody looks for, or none for all. */
export function noneFound(db: Database, called: string, types: readonly string[] = ['guide']): string {
  const why = types.includes('guide') ? whyNoGuides(readShared(Kept.shared(db)).value.lost) : undefined;
  return [`No record matching ${called}`, ...shutNotices(db), ...(why === undefined ? [] : [sentence(why)])].join('\n');
}
