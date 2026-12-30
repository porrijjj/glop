import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { use } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useConnection, type Connection } from './connection.ts';
import { ProjectContext } from './project.ts';

/** The question about a record. */
export const askedRecord = (ask: Connection['ask'], project: string | undefined, record: RecordId | undefined) =>
  ask.show.queryOptions(
    { project: project ?? '', name: record ?? '', all: true },
    { enabled: project !== undefined && record !== undefined, meta: { told: true } },
  );

/**
 * All there is to know about a record. The one before stays until the next is here. What shows it says when it is gone.
 * Nothing is known while the project is still being read.
 */
export function useRecord(record: RecordId | undefined) {
  const { ask } = useConnection();
  const project = use(ProjectContext)?.id;
  return useQuery({ ...askedRecord(ask, project, record), placeholderData: keepPreviousData });
}

export type Known = NonNullable<ReturnType<typeof useRecord>['data']>;
