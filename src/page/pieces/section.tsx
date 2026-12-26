import type { ReactNode } from 'react';

interface Props {
  title: string;
  /** Beside its title, such as where the record stands. */
  beside?: ReactNode;
  /** The first has no line above it. */
  first: boolean;
  children: ReactNode;
}

/** One part of Details, from edge to edge. All have the same rank, and the title stays while you are in it. */
export const Section = ({ title, beside, first, children }: Props) => (
  <section aria-label={title} className={first ? '' : 'border-t border-line'}>
    <header className="sticky top-0 z-above flex items-baseline gap-3 bg-page px-side pt-5 pb-1">
      <h3 className="text-4 font-3 tracking-snug">{title}</h3>
      {beside}
    </header>
    <div className="isolate px-side pt-2 pb-5">{children}</div>
  </section>
);
