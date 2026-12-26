/** What an extension brings to draw something in the page, such as a view. Its code is loaded once somebody looks at it. */
import { use, type ComponentType } from 'react';
import { codeOf, type Drawn } from './code.ts';
import { DrawnBy } from './drawn-by.tsx';
import { DrawingContext } from './types.ts';

interface Props<Given> {
  drawn: Drawn;
  given: Given;
}

const codeIn = <Given,>(Code: ComponentType<Given>) => ({ Code });

export function Brought<Given extends object>({ drawn, given }: Props<Given>) {
  const drawing = use(DrawingContext);
  if (!drawing) return null;
  const { Code } = use(codeOf(drawn, drawing.load, codeIn<Given>));
  return (
    <DrawnBy extension={drawn.by}>
      <Code {...given} />
    </DrawnBy>
  );
}
