import { createContext, useState, type ReactNode } from 'react';

/** What scrolls around a list. */
export const RoomContext = createContext<HTMLElement | null>(null);

const kinds = {
  /** Words and whatever is read. */
  usual: 'px-side pt-4 pb-6',
  /** What you read from top to bottom, in one column in the middle. */
  read: 'keeps-width px-side pt-4 pb-6',
  /** Cards and groups of them, which bring the room above them, and keep their width with or without a scroll bar. */
  cards: 'keeps-width px-side pb-6',
  /** A table, which reaches all edges. Its rows bring their own room. */
  table: '',
  /** A board, whose columns end at the bottom of the window. In a very low one it scrolls instead. */
  board: 'board-room px-side pt-4 pb-2',
  /** A column of a board. Its scroll bar stands in the room between two of them. */
  column: 'column-room',
  /** The list beside a record, whose rows reach further out than their words. */
  list: 'list-room pt-2 pb-3 text-2',
};

interface Props {
  kind?: keyof typeof kinds;
  children: ReactNode;
}

/** The place that scrolls. The lists in it draw only what is near its middle. */
export function Room({ kind = 'usual', children }: Props) {
  const [room, setRoom] = useState<HTMLElement | null>(null);
  return (
    <div ref={setRoom} className={`keeps-place min-h-0 flex-1 overflow-auto ${kinds[kind]}`}>
      {/* Grows with anything in it, which is how a list notices that something above it did */}
      <div className={kind === 'read' ? 'mx-auto max-w-reading' : ''}>
        <RoomContext value={room}>{children}</RoomContext>
      </div>
    </div>
  );
}
