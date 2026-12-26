/** The side the list is in, as wide as somebody made it. Alone it is all there is. */
import { useState, type ReactNode } from 'react';
import { memory, useMemory } from '#page/data/memory.ts';
import { Edge } from '#page/pieces/edge.tsx';
import { useWidth } from './lay-out.ts';

interface Props {
  name: string;
  isAlone: boolean;
  /** Draws what is in it, which has this much room. */
  children: (width: number) => ReactNode;
}

export function ListSide({ name, isAlone, children }: Props) {
  const [room, ref] = useWidth();
  const [kept, keep] = useMemory(memory.listWidth);
  const [size, setSize] = useState<number>();
  const width = size ?? kept;
  const onKeep = (to?: number) => {
    setSize(undefined);
    keep(to);
  };
  return (
    <nav
      aria-label={name}
      className={`list-box flex ${isAlone ? 'flex-1' : 'list-beside border-r border-line bg-quiet'}`}
      style={isAlone || width === undefined ? {} : { ['--list' as string]: `${width}px` }}
    >
      <div ref={ref} className="flex min-h-0 min-w-0 flex-1 flex-col">
        {room !== null && children(room)}
      </div>
      {!isAlone && <Edge label="Resize list" side="right" onSize={setSize} onKeep={onKeep} />}
    </nav>
  );
}
