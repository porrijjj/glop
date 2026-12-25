/** The side the list is in, as wide as somebody made it. Alone it is all there is. */
import { useState, type ReactNode } from 'react';
import { memory, useMemory } from '#page/data/memory.ts';
import { Edge } from '#page/pieces/edge.tsx';
import { Room } from '#page/pieces/room.tsx';

export function ListSide({ name, isAlone, children }: { name: string; isAlone: boolean; children: ReactNode }) {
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
      <Room kind="list">{children}</Room>
      {!isAlone && <Edge label="Resize list" side="right" onSize={setSize} onKeep={onKeep} />}
    </nav>
  );
}
