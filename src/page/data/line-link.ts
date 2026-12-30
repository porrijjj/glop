/** Where a line in the activity of a record is. */
import type { Event } from '#calls/shapes/activity.ts';
import { placeBeside, placeOver, toAddress, usePlace, withLink, type Link, type Place } from './address.ts';
import { startAnew } from './memory.ts';
import type { OneLine } from './one-line.ts';
import { useProject } from './project.ts';

/** Leads from a place to a line in the activity of a record. */
export function toLine(from: Place, { project, record, at }: Pick<OneLine, 'project' | 'record' | 'at'>) {
  const link: Link = { kind: 'record', record, at };
  // It goes there, also when that record is still open and somebody left it elsewhere
  const onClick = () => {
    for (const place of [placeOver(link), placeBeside(record)]) startAnew(project, place);
  };
  return { href: toAddress(withLink(from, link)), onClick };
}

/** Where a line in the activity of several records leads: to itself, in the activity of its own record. */
export function useLineLink({ id, record }: Pick<Event, 'id' | 'record'>) {
  const { id: project } = useProject();
  return { id: record, ...toLine(usePlace(), { project, record, at: id.slice(record.length + 1) }) };
}
