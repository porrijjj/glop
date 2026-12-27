/** What Extensions and Library are made of, so both have the same room: the search, and sections with rows. */
import type { ReactNode } from 'react';
import { Search } from '#page/pieces/search.tsx';
import { Section } from '#page/pieces/section.tsx';

interface SearchProps {
  label: string;
  words: string;
  setWords: (words: string) => void;
  /** What there is to know before the first of them. */
  children?: ReactNode;
}

export const SearchOver = ({ label, words, setWords, children }: SearchProps) => (
  <div className="grid gap-3 px-side pt-4 text-2">
    <Search label={label} value={words} onChange={setWords} />
    {children}
  </div>
);

interface Props {
  title: string;
  /** Where it is from, right under its title. */
  under?: ReactNode;
  first: boolean;
  children: ReactNode;
}

export const ExtensionSection = ({ title, under, first, children }: Props) => (
  <Section title={title} under={under} first={first}>
    <div className="grid gap-3 pt-1 text-2">{children}</div>
  </Section>
);
