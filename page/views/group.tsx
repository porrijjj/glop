/** The heading of a group, in every view. */
import type { ReactNode } from 'react';
import type { Group, Names } from '#page/data/lines.ts';
import { GroupHeading } from '#page/pieces/heading.tsx';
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
  return { name, look: <Pill name={name} group={{ name: property.name, icon, color }} /> };
}

/** Whether there is anything to head. When nothing splits the records, they are one group without a value. */
export const isSplit = (groups: readonly Group[]) => groups.some(({ value }) => value !== undefined);

interface Props {
  shown: (names: Names) => Shown;
  names: Names;
  group: Group;
  isFirst: boolean;
  onFold: OnFold;
}

/** Above the cards of a group. */
export function CardsHeading({ shown: toShown, names, group, isFirst, onFold }: Props) {
  const shown = toShown(names);
  const { row, open, count, key } = group;
  const { name, look } = valueOfGroup(shown, group);
  const { byId, linkTo } = shown;
  return (
    <GroupHeading
      name={name}
      count={count}
      open={open}
      onFold={onFold(key)}
      first={isFirst}
      {...(row && { record: { href: linkTo(row.id), sign: signOf(byId, row) } })}
    >
      {look}
    </GroupHeading>
  );
}
