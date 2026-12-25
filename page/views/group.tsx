/** The heading of a group, in every view. */
import type { ReactNode } from 'react';
import type { Group, Names } from '#page/data/lines.ts';
import { GroupHeading } from '#page/pieces/heading.tsx';
import { iconOf } from '#page/pieces/icons.ts';
import { Pill } from '#page/pieces/pill.tsx';
import { Status } from '#page/pieces/status.tsx';
import type { Shown } from './facts.tsx';
import type { OnFold } from './folds.ts';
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
  return { name, look: <Pill name={name} group={{ name: property.name, icon: iconOf(icon), color }} /> };
}

interface Props {
  shown: (names: Names) => Shown;
  names: Names;
  group: Group;
  isFirst: boolean;
  onFold: OnFold;
}

/** What a heading above cards says. One that is a record opens it. */
export function headingOf(shown: Shown, group: Group) {
  const { row, count } = group;
  const { name, look: children } = valueOfGroup(shown, group);
  const { byId, linkTo } = shown;
  return { name, count, children, ...(row && { record: { href: linkTo(row.id), sign: signOf(byId, row) } }) };
}

/** Above the cards of a group. */
export function CardsHeading({ shown, names, group, isFirst, onFold }: Props) {
  const { children, ...heading } = headingOf(shown(names), group);
  return (
    <GroupHeading {...heading} open={group.open} onFold={onFold(group.key)} first={isFirst}>
      {children}
    </GroupHeading>
  );
}
