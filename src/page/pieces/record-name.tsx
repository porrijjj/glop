import type { ReactNode } from 'react';
import type { Face as Shown } from '#calls/shapes/records.ts';
import { Face } from './face.tsx';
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
  /** What it was forked from, in words. */
  fork?: string;
  /** The first thing that is wrong with its data, and how many more there are. */
  problem?: string;
}

/** What follows the name of a record, each saying more when you point at it. */
export const Marks = ({ fork, problem }: MarksProps): ReactNode => (
  <>
    {fork !== undefined && <Mark icon="fork" says={fork} className="text-blue" />}
    {problem !== undefined && <Mark icon="failed" says={problem} className="text-red" />}
  </>
);

const Mark = ({ icon, says, className }: { icon: IconName; says: string; className: string }) => (
  <span title={says} className={`above ml-1 flex-none ${className}`}>
    <Icon name={icon} label={says} />
  </span>
);
