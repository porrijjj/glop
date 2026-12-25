/** What compares a file with the same one of another record. */
import { createPortal } from 'react-dom';
import { Either } from '#page/pieces/either.tsx';
import { Choose } from '#page/pieces/menu.tsx';
import type { Kept } from './kept.ts';
import { wayOf, ways, type Alike } from './sides.ts';

interface Props {
  alike: Alike;
  kept: Pick<Kept, 'against' | 'compareWith'>;
  /** Where it stands, before all other buttons. */
  at: Element | null;
}

export function CompareWith({ alike: { others }, kept: { against, compareWith }, at }: Props) {
  const picked = others.find(({ id }) => id === against)?.id;
  const chooser = (
    <Choose
      name="Compare with"
      options={others}
      picked={picked}
      onPick={compareWith}
      {...(picked !== undefined && { none: { name: 'Stop comparing', onPick: () => compareWith() } })}
    />
  );
  return at && createPortal(<span className="order-first mr-2 flex">{chooser}</span>, at);
}

export const Ways = ({
  kept: { comparison, keepComparison },
}: {
  kept: Pick<Kept, 'comparison' | 'keepComparison'>;
}) => (
  <Either
    label="Comparison"
    options={ways}
    picked={wayOf(comparison?.way)}
    onPick={(way) => keepComparison({ ...comparison, way })}
  />
);
