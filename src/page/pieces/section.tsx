import type { ReactNode, Ref } from 'react';

interface Props {
  title: ReactNode;
  /** Beside its title, such as where the record stands. */
  beside?: ReactNode;
  /** Right under its title, such as where all in it is from. */
  under?: ReactNode;
  /** The first has no line above it. */
  first: boolean;
  children: ReactNode;
  ref?: Ref<HTMLElement> | undefined;
}

/** One part of Details, from edge to edge. All have the same rank, and the title stays while you are in it. */
export const Section = ({ title, beside, under, first, children, ref }: Props) => (
  // Some of the room over the title is not the header's, which would lie over the ring of what stands above it
  <section
    ref={ref}
    aria-label={typeof title === 'string' ? title : undefined}
    className={`pt-2 ${first ? '' : 'border-t border-line'}`}
  >
    <header className="sticky top-0 z-above grid gap-1 bg-page px-side pt-4 pb-1">
      <div className="flex items-baseline gap-3">
        <h3 className="text-4 font-3 tracking-snug">{title}</h3>
        {beside}
      </div>
      {under !== undefined && <div className="text-1">{under}</div>}
    </header>
    <div className="under-title isolate px-side pt-2 pb-5">{children}</div>
  </section>
);
