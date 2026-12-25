/** The heading of a group, in every view. */
import type { ReactNode } from 'react';
import type { Group } from '#page/data/lines.ts';
import { GroupHeading } from '#page/pieces/heading.tsx';
import { Pill } from '#page/pieces/pill.tsx';
import { Status } from '#page/pieces/status.tsx';
import type { Shown } from './facts.tsx';
import { useFolds } from './folds.ts';
import { namedIn, signOf } from './named.ts';

/** What the records of a group have in common, in words and as it looks. A name is only its words. */
export function valueOfGroup({ byId, names }: Shown, { value, row }: Group): { name: string; look?: ReactNode } {
  if (row) return { name: row.name };
  const property = value && byId.properties.get(value.property);
  if (!property) return { name: '' };
  const { id, name, tone, hollow = false } = namedIn(byId, names, property, String(value.choice));
  // Only a status has a dot, and what it counts as is only its words
  if (tone && String(property.id) === 'status')
    return { name, look: <Status name={name} tone={tone} hollow={hollow} size="around" /> };
  const { icon, color } = property;
  if (id === '' || icon === undefined || color === undefined) return { name };
  return { name, look: <Pill name={name} group={{ name: property.name, icon, color }} /> };
}

interface Props {
  shown: Shown;
  group: Group;
  /** Which row of all it is, from 0. */
  at: number;
  /** Where the page remembers what is folded. */
  place: string;
}

/** What a heading above cards says. One that is a record opens it. */
export function headingOf(shown: Shown, group: Group) {
  const { row, count } = group;
  const { name, look: children } = valueOfGroup(shown, group);
  const { byId, hrefOf } = shown;
  return { name, count, children, ...(row && { record: { href: hrefOf(row.id), sign: signOf(byId, row) } }) };
}

/** Above the cards of a group. */
export function CardsHeading({ shown, group, at, place }: Props) {
  const onFold = useFolds(place);
  const { children, ...heading } = headingOf(shown, group);
  return (
    <GroupHeading {...heading} open={group.open} onFold={onFold(group.key)} first={at === 0}>
      {children}
    </GroupHeading>
  );
}
