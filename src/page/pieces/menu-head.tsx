/** What stays at the top of a menu or another panel while its rows scroll. */
import type { ReactNode } from 'react';
import type { MenuRows } from './choices.ts';
import { Either } from './either.tsx';
import { Search } from './search.tsx';

interface TopProps extends Pick<FinderProps, 'words' | 'onChange'> {
  turn: MenuRows['turn'];
  isLong: boolean;
}

/** What stays above the rows of a menu, if anything does. */
export function Top({ turn, isLong, words, onChange }: TopProps) {
  const search = isLong ? <Search label="Search" value={words} onChange={onChange} /> : null;
  if (!turn && !isLong) return null;
  return (
    <Head>
      <div className="flex flex-1 flex-col gap-1">
        {turn && <Either wide {...turn} />}
        {search}
      </div>
    </Head>
  );
}

interface FinderProps {
  words: string;
  onChange: (words: string) => void;
  /** Beside the field. */
  children?: ReactNode;
}

/** What stays at the top of a panel. */
const Head = ({ children }: { children: ReactNode }) => (
  <div className="sticky -top-1 z-above -mx-1 -mt-1 mb-1 flex gap-1 border-b border-line bg-raised p-1">{children}</div>
);

/** The search there. */
export const Finder = ({ words, onChange, children }: FinderProps) => (
  <Head>
    <div className="flex-1">
      <Search label="Search" value={words} onChange={onChange} />
    </div>
    {children}
  </Head>
);
