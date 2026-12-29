import { createContext, use, useState, type ReactNode } from 'react';

/** What scrolls around a list. */
export const RoomContext = createContext<HTMLElement | null>(null);
/** What scrolls to the side, which in a section is only the table. */
export const AcrossContext = createContext<HTMLElement | null>(null);
/** Whether a view stands in a section, where all of it moves with the page and has no edges of its own. */
export const InSectionContext = createContext(false);

const kinds = {
  /** Words and whatever is read. */
  usual: 'px-side ends-6',
  /** What a stage of an asset holds, under its tabs. */
  stage: 'px-side ends-6',
  /** Files in groups, which bring the room above them. */
  shelf: 'px-side ends-6',
  /** What you read from top to bottom, in one column in the middle. */
  read: 'keeps-width px-side ends-6',
  /** Cards and groups of them, which bring the room above them, and keep their width with or without a scroll bar. */
  cards: 'keeps-width px-side ends-6',
  /** A table, which reaches all edges. Its rows bring their own room. */
  table: '',
  /** A board, whose columns end at the bottom of the window, and scroll clear of a toast. In a very low one it scrolls instead. */
  board: 'board-room px-side pb-2',
  /** A column of a board. Its scroll bar stands in the room between two of them. */
  column: 'column-room overflow-x-hidden',
  /** The sections of a record, which bring their own room. */
  sections: 'sections-room',
  /** The list beside a record, whose rows reach further out than their words. */
  list: 'list-room overflow-x-hidden ends-3 text-2',
};

/** The room above comes from what is in it. On what scrolls, it would show the rows above a heading that stays at the top. */
const inside: Partial<Record<keyof typeof kinds, string>> = {
  usual: 'pt-4',
  stage: 'pt-3',
  read: 'mx-auto max-w-reading pt-4',
  board: 'pt-4',
  list: 'pt-2',
};

interface Props {
  kind?: keyof typeof kinds;
  children: ReactNode;
}

/**
 * The place that scrolls. The lists in it draw only what is near its middle. What is only read aloud scrolls along, or it
 * would make whatever is around this higher.
 */
export function Room({ kind = 'usual', children }: Props) {
  const [room, setRoom] = useState<HTMLElement | null>(null);
  if (use(InSectionContext)) {
    if (kind !== 'table') return <div className={kind === 'read' ? 'in-section' : ''}>{children}</div>;
    return (
      <div ref={setRoom} className="table-in-section">
        <AcrossContext value={room}>{children}</AcrossContext>
      </div>
    );
  }
  return (
    <div
      ref={setRoom}
      className={`keeps-place relative min-h-0 flex-1 overflow-auto ${kinds[kind]} ${kind === 'board' ? '' : 'ends-clear'}`}
    >
      {/* Grows with anything in it, which is how a list notices that something above it did */}
      <div className={inside[kind]}>
        <RoomContext value={room}>
          <AcrossContext value={room}>{children}</AcrossContext>
        </RoomContext>
      </div>
    </div>
  );
}
