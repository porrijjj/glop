import type { ComponentProps, ReactNode } from 'react';
import type { Face as Shown } from '#calls/shapes/records.ts';
import { Face } from './face.tsx';
import { besideIt } from './glance.tsx';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';

/** What a record is, and for a user their picture. */
export interface Sign {
  type: { name: string; icon: IconName };
  face?: Shown;
}

/** What stands before the name of a record: the picture of a user, and for any other the icon of its type. In a title it has a little more room. */
export const TypeIcon = ({ type, face, title = false }: Sign & { title?: boolean }) =>
  face ? (
    <Face face={face} />
  ) : (
    <span title={type.name} className={`flex-none text-soft ${title ? 'title-sign' : ''}`}>
      <Icon name={type.icon} label={type.name} size={2} />
    </span>
  );

interface Props {
  name: string;
  /** Left out for a name that is no record here, which is only text. */
  record?: { id: string; href: string; sign: Sign };
}

/** A record, wherever a line names one. */
export const RecordName = ({ name, record }: Props) =>
  record ? (
    <a href={record.href} data-glance={record.id} className="hover:underline">
      <span className="mr-1">
        <TypeIcon {...record.sign} />
      </span>
      {name}
    </a>
  ) : (
    <span>{name}</span>
  );

interface MarksProps {
  /** The first thing that is wrong with its data, and how many more there are. */
  problem?: string;
}

/** What follows the name of a record with a problem. It says more when you point at it. */
export const Marks = ({ problem }: MarksProps): ReactNode =>
  problem !== undefined && (
    <span title={problem} className="above ml-1 flex-none text-red">
      <Icon name="failed" label={problem} />
    </span>
  );

/** Somebody who chose something, among all who did. */
export type Somebody = ComponentProps<typeof RecordName>;

/** With the names of all of them, for whoever can't see that list. */
export const saying = (text: string, joined: string, who: readonly Somebody[]): string =>
  who.length === 0 ? text : text + joined + who.map(({ name }) => name).join(', ');

/** The names of all of them beside it, as its props. */
export const listOf = (who: readonly Somebody[]) =>
  who.length === 0
    ? {}
    : besideIt(
        <div className="grid w-fit max-w-full gap-1 rounded-3 border border-line bg-raised px-3 py-2 text-2">
          {who.map((one) => (
            <RecordName key={one.record?.id ?? one.name} {...one} />
          ))}
        </div>,
      );
