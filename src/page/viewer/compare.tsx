/** What compares a file with the one in its place in another record. */
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Either } from '#page/pieces/either.tsx';
import { Choose } from '#page/pieces/menu.tsx';
import type { Kept } from './kept.ts';
import { wayOf, ways, type Alike } from './sides.ts';

interface Props {
  /** What the place of the file adds. */
  tools: ReactNode;
  alike: Alike | undefined;
  kept: Pick<Kept, 'against' | 'compareWith'>;
  /** Where all buttons stand. */
  at: Element | null;
}

/** What stands before all other buttons, and stays while the file under it changes. */
export const FirstTools = ({ tools, alike, kept, at }: Props) =>
  at &&
  (tools !== undefined || alike) &&
  createPortal(
    <span className="order-first mr-2 flex flex-wrap items-center gap-1">
      {tools}
      {alike && <CompareWith alike={alike} kept={kept} />}
    </span>,
    at,
  );

function CompareWith({ alike: { others }, kept: { against, compareWith } }: Pick<Props, 'kept'> & { alike: Alike }) {
  const picked = others.find(({ id }) => id === against)?.id;
  return (
    <Choose
      name="Compare with"
      options={others}
      picked={picked}
      onPick={compareWith}
      {...(picked !== undefined && { none: { name: 'Stop comparing', onPick: () => compareWith() } })}
    />
  );
}

export const Ways = ({
  kept: { comparison, keepComparison },
}: {
  kept: Pick<Kept, 'comparison' | 'keepComparison'>;
}) => (
  <Either
    label="Comparison mode"
    options={ways}
    picked={wayOf(comparison?.way)}
    onPick={(way) => keepComparison({ ...comparison, way })}
  />
);
