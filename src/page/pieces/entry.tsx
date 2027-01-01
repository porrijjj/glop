import { useState, type ReactNode, type Ref } from 'react';
import type { ButtonProps } from './button.tsx';
import { Menu } from './menu.tsx';
import { Prompt, type Asks } from './prompt.tsx';
import { SkeletonBox, SkeletonLine } from './skeleton.tsx';

interface Props {
  name: ReactNode;
  /** What it is for, in its own words, on one line. */
  says?: ReactNode;
  /** Small facts about it. */
  quiet?: ReactNode;
  /** What went wrong with it, or what to know, in the place where it happened. */
  notice?: ReactNode;
  /** The one button for what somebody would do with it now, and `More` for the rest. */
  children?: ReactNode;
  ref?: Ref<HTMLLIElement> | undefined;
}

/** Something with a name in a list that is only read, with what can be done with it at the end of its row. It stands in `Entries`. */
export const Entry = ({ name, says, quiet, notice, children, ref }: Props) => (
  <Line ref={ref}>
    <div className="entry">
      <div className="grid min-w-0 gap-1">
        <span className="font-2 wrap-anywhere">{name}</span>
        {says !== undefined && <span className="cut-short">{says}</span>}
        {quiet !== undefined && <span className="text-1 wrap-anywhere text-soft">{quiet}</span>}
      </div>
      {children !== undefined && <span className="flex items-center gap-2">{children}</span>}
    </div>
    {notice}
  </Line>
);

/** A row of `Entries` that is still coming. */
export const EntryComing = () => (
  <Entry name={<SkeletonLine />} says={<SkeletonLine length="long" />} quiet={<SkeletonLine length="short" />}>
    <SkeletonBox size="h-control-2 w-share" />
  </Entry>
);

/** One that is no more than its own words, or whatever else stands between two lines of the list. */
export const Line = ({ ref, children }: Pick<Props, 'ref' | 'children'>) => (
  <li ref={ref} className="grid gap-3 border-line py-3 text-2 not-first:border-t first:pt-0 last:pb-0">
    {children}
  </li>
);

/** The list around them. In little room, what can be done stands under each. */
export const Entries = ({ children }: { children?: ReactNode }) => (
  <div className="entries">
    <ul>{children}</ul>
  </div>
);

interface Deed {
  name: string;
  /** A website that it opens beside Glopper. */
  href?: string;
  onChoose?: () => void;
  /** What it asks before it does that. */
  asks?: Asks | undefined;
}

interface MoreProps {
  /** What all of it is about. */
  name: string;
  /** With none of either there are no dots. */
  deeds: readonly Deed[];
  /** Those that take something away, so they stand under a line. */
  last?: readonly Deed[];
  off?: boolean;
  /** What somebody chose there is on its way. */
  going?: boolean;
  look?: ButtonProps['look'];
}

const NONE: readonly never[] = [];

/** What else can be done with it, behind three dots at the end of its row. */
export function More({ name, deeds, last = NONE, off = false, going = false, look = 'plain' }: MoreProps) {
  const [asking, setAsking] = useState<Deed>();
  const all = [...deeds, ...last];
  if (all.length === 0) return null;
  const rows = all.map((deed, i) => ({
    id: deed.name,
    name: deed.name,
    href: deed.href,
    onChoose: deed.asks ? () => setAsking(deed) : deed.onChoose,
    apart: i > 0 && i === deeds.length,
  }));
  return (
    <>
      <Menu
        atEnd
        look={look}
        icon="more"
        label="More actions"
        name={name}
        rows={{ kind: 'deeds', rows }}
        off={off && !going}
        going={going}
      />
      {asking?.asks && (
        <Prompt
          {...asking.asks}
          accept={asking.name}
          onAccept={() => {
            setAsking(undefined);
            asking.onChoose?.();
          }}
          onClose={() => setAsking(undefined)}
        />
      )}
    </>
  );
}
