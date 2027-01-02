/** What Extensions and Library are made of, so both have the same room: the search, and sections with rows. */
import type { ReactNode, Ref } from 'react';
import { Entries, EntryComing } from '#page/pieces/entry.tsx';
import { Search } from '#page/pieces/field.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Section } from '#page/pieces/section.tsx';
import { SkeletonLine, Skeleton, SkeletonTitle } from '#page/pieces/skeleton.tsx';

interface SearchProps {
  label: string;
  words: string;
  setWords: (words: string) => void;
  /** What stands beside it. */
  beside?: ReactNode;
  /** What there is to know before the first of them. */
  children?: ReactNode;
}

export const SearchOver = ({ label, words, setWords, beside, children }: SearchProps) => (
  <div className="grid gap-3 px-side pt-4 text-2">
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <Search label={label} value={words} onChange={setWords} />
      </div>
      {beside}
    </div>
    {children}
  </div>
);

interface Props {
  title: ReactNode;
  /** What can be done with all of it, at the end of the line of its title. */
  more?: ReactNode;
  /** Where it is from, right under its title. */
  under?: ReactNode;
  first: boolean;
  children: ReactNode;
  ref?: Ref<HTMLElement> | undefined;
}

export const ExtensionSection = ({ title, more, under, first, children, ref }: Props) => (
  <Section
    ref={ref}
    title={title}
    beside={more !== undefined && <span className="-my-1 ml-auto self-center">{more}</span>}
    under={under}
    first={first}
  >
    <div className="grid gap-3 pt-1 text-2">{children}</div>
  </Section>
);

export const NoMatch = () => <Says>No matching extensions.</Says>;

/** A section of them that isn't there yet. */
export const SectionComing = ({ under = false }: { under?: boolean }) => (
  <Skeleton>
    <ExtensionSection title={<SkeletonTitle />} under={under ? <SkeletonLine /> : undefined} first>
      <Entries>
        <EntryComing />
        <EntryComing />
        <EntryComing />
      </Entries>
    </ExtensionSection>
  </Skeleton>
);
