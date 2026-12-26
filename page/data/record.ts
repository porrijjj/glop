import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useConnection, type Connection } from './connection.ts';
import { useProject } from './project.ts';

/** The question about a record. */
export const askedRecord = (ask: Connection['ask'], project: string, record: RecordId | undefined) =>
  ask.show.queryOptions({ project, name: record ?? '' }, { enabled: record !== undefined, meta: { told: true } });

/** All there is to know about a record. The one before stays until the next is here. What shows it says when it is gone. */
export function useRecord(record: RecordId | undefined) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  return useQuery({ ...askedRecord(ask, project, record), placeholderData: keepPreviousData });
}

export type Known = NonNullable<ReturnType<typeof useRecord>['data']>;
