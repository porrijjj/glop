/** What the lists on the page already say about a record, so its title is there with the click. */
import type { QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useConnection } from './connection.ts';
import { recordOf, type Found } from './lines.ts';

/** The newest that any of them knows. None when no list has it, such as after a link from somewhere else. */
function newestOf(queries: QueryClient, record: RecordId) {
  const lists = ['list', 'more'].flatMap((name) => queries.getQueryCache().findAll({ queryKey: [name] }));
  return lists
    .toSorted((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
    .flatMap(({ queryKey }) => {
      const { groups = [], lines = [], names = {} } = queries.getQueryData<Found>(queryKey) ?? {};
      const row = [...groups.map((group) => group.row), ...lines.map(recordOf)].find((one) => one?.id === record);
      return row ? { row, names } : [];
    })[0];
}

export function useRowSoFar(record: RecordId) {
  const { queries } = useConnection();
  return useMemo(() => newestOf(queries, record), [queries, record]);
}
