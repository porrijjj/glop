import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useConnection } from './connection.ts';
import { useProject } from './project.ts';

/** All there is to know about a record. The one before stays until the next is here. What shows it says when it is gone. */
export function useRecord(record: RecordId | undefined) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  return useQuery(
    ask.show.queryOptions(
      { project, name: record ?? '' },
      { enabled: record !== undefined, placeholderData: keepPreviousData, meta: { told: true } },
    ),
  );
}

export type Known = NonNullable<ReturnType<typeof useRecord>['data']>;
