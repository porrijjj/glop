import { createContext, useState, type ReactNode } from 'react';

/** What scrolls around a list. */
export const RoomContext = createContext<HTMLElement | null>(null);

/** The place that scrolls. The lists in it draw only what is near its middle. */
export function Room({ children }: { children: ReactNode }) {
  const [room, setRoom] = useState<HTMLElement | null>(null);
  return (
    <div ref={setRoom} className="keeps-place flex-1 overflow-auto px-side pt-4 pb-6">
      {/* Grows with anything in it, which is how a list notices that something above it did */}
      <div>
        <RoomContext value={room}>{children}</RoomContext>
      </div>
    </div>
  );
}
