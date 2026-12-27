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

/** Something with a name in a list that is only read, with what can be done with it at the end of its row. */
export const Entry = ({ name, says, quiet, notice, children }: Props) => (
  <li className="grid gap-3 border-line py-3 text-2 not-first:border-t first:pt-0 last:pb-0">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="grid min-w-1/2 flex-1 gap-1 wrap-anywhere">
        <span className="font-2">{name}</span>
        {says !== undefined && <span>{says}</span>}
        {quiet !== undefined && <span className="text-1 text-soft">{quiet}</span>}
      </div>
      {children !== undefined && <span className="flex flex-none flex-wrap items-center gap-2">{children}</span>}
    </div>
    {notice}
  </li>
);

interface EntriesProps {
  loading: boolean;
  /** What is coming. */
  icon: IconName;
  children?: ReactNode;
}

/** The list around them, with room for the ring until they are there. */
export const Entries = ({ loading, icon, children }: EntriesProps) => (
  <div className={`relative ${loading ? 'min-h-ring' : ''}`}>
    <ul>{children}</ul>
    <Loading loading={loading} icon={icon} clear />
  </div>
);
