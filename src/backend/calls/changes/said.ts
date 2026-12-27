/** What somebody says about an epic, a task or an asset, and which records they mean. */
import { recordNamed, whyUnread } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Given } from './choose.ts';

export interface Said {
  readonly rename?: string | undefined;
  readonly description?: string | null | undefined;
  readonly epics?: readonly string[] | undefined;
  readonly mentions?: readonly string[] | undefined;
  readonly branch?: string | null | undefined;
  readonly pullRequest?: string | null | undefined;
  readonly properties?: Readonly<Record<string, Given>> | undefined;
  readonly requestedBy?: string | undefined;
}

/** The IDs of records of these types that somebody names, each once. */
export const idsIn = ({ db, items }: Now, named: readonly string[], ...types: readonly string[]): string[] => [
  ...new Set(
    named.map((one) => {
      const record = items.record(recordNamed(db, one, types));
      if (record.type === undefined) throw new Refused(whyUnread(record));
      return record.id;
    }),
  ),
];
