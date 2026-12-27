/** What stands beside a file, or below it when there is little room. It never lies over the file. */
import { useState, type ReactNode } from 'react';
import { Button } from '#page/pieces/button.tsx';
import { Edge } from '#page/pieces/edge.tsx';
import { lower } from '#calls/shapes/lower.ts';
import type { Open } from './beside.tsx';
import type { Kept, Room } from './kept.ts';

interface Props {
  open: Open | undefined;
  kept: Pick<Kept, 'turnTo' | 'room' | 'keepRoom'>;
  /** The file. */
  children: ReactNode;
}

const pixels = (size?: number) => (size === undefined ? undefined : `${size}px`);

export function SideBar({ open, kept: { turnTo, room, keepRoom }, children }: Props) {
  const [drag, setDrag] = useState<Room>();
  const { width, height } = { ...room, ...drag };
  const keep = (to: Room) => {
    setDrag(undefined);
    keepRoom({ ...room, ...to });
  };
  const says = open && lower(open.name);
  return (
    <div
      className={`grid min-h-0 flex-1 ${open ? 'file-and-side' : ''}`}
      style={{ ['--side-width' as string]: pixels(width), ['--side-height' as string]: pixels(height) }}
    >
      {children}
      {open && (
        <aside aria-label={open.label ?? open.name} className="side-bar flex flex-col bg-raised text-2">
          <Edge
            label={`Resize ${says}`}
            side="left"
            onSize={(size) => setDrag({ width: size })}
            onKeep={(size) => keep({ width: size })}
          />
          <Edge
            label={`Resize ${says}`}
            side="above"
            onSize={(size) => setDrag({ height: size })}
            onKeep={(size) => keep({ height: size })}
          />
          <header className="flex min-h-control-3 flex-none items-center justify-between border-b border-line pr-2 pl-4">
            <h3 className="text-3 font-3 tracking-snug">{open.name}</h3>
            <span className="relative on-top flex">
              <Button look="plain" icon="close" label={`Close ${says}`} onClick={() => turnTo()} />
            </span>
          </header>
          <div className="ends-clear min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
            {open.shows}
          </div>
        </aside>
      )}
    </div>
  );
}
