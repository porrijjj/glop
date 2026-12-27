import type { ReactNode } from 'react';
import type { IconName } from './icons.ts';
import { Loading } from './loading.tsx';

interface Props {
  name: string;
  /** What it is for, in its own words. */
  says?: string | undefined;
  /** Small facts about it. */
  quiet?: ReactNode;
  /** What went wrong with it, or what to know, in the place where it happened. */
  notice?: ReactNode;
  /** The buttons for what can be done with it. */
  children?: ReactNode;
}

/** Something with a name in a list that is only read, with what can be done with it at the end of its row. It stands in `Entries`. */
export const Entry = ({ name, says, quiet, notice, children }: Props) => (
  <li className="grid gap-3 border-line py-3 text-2 not-first:border-t first:pt-0 last:pb-0">
    <div className="entry">
      <div className="grid gap-1 wrap-anywhere">
        <span className="font-2">{name}</span>
        {says !== undefined && <span>{says}</span>}
        {quiet !== undefined && <span className="text-1 text-soft">{quiet}</span>}
      </div>
      {children !== undefined && <span className="flex flex-wrap items-center gap-2">{children}</span>}
    </div>
    {notice}
  </li>
);

interface EntriesProps {
  loading?: boolean;
  /** What is coming. */
  icon?: IconName;
  children?: ReactNode;
}

/** The list around them, with room for the ring until they are there. In little room, what can be done stands under each. */
export const Entries = ({ loading = false, icon = 'list', children }: EntriesProps) => (
  <div className={`entries relative ${loading ? 'min-h-ring' : ''}`}>
    <ul>{children}</ul>
    <Loading loading={loading} icon={icon} clear />
  </div>
);
