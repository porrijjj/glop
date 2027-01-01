/** The small facts of a record, always last: where it stands, its pills, then quiet text ending with the date. */
import type { ComponentProps, ReactNode } from 'react';
import { Pill } from './pill.tsx';
import { Status } from './status.tsx';
import { Time } from './time.tsx';

const Between = () => (
  <span aria-hidden className="mx-1 flex-none">
    ·
  </span>
);

export interface Fact {
  id: string;
  /** Before a value that doesn't say by itself what it is. */
  name?: string | undefined;
  value: ReactNode;
  /** A sentence, which can go on in another line. */
  goesOn?: boolean;
}

interface LineProps {
  facts: readonly Fact[];
  /** When it last changed, at the end. */
  at?: string;
  /** After all of them, and the first to give way: it only has the room they leave. */
  note?: string | undefined;
  /** Right after the last of them. */
  end?: ReactNode;
}

/**
 * Quiet text, with a dot between any two, which is never at the end of a line. What follows a sentence goes on in the next
 * line as one when there is no room beside it.
 */
export function QuietLine({ facts, at, note, end }: LineProps) {
  const all: readonly Fact[] = at === undefined ? facts : [...facts, { id: 'at', value: <Time at={at} /> }];
  const after = all.findLastIndex(({ goesOn }) => goesOn === true) + 1;
  const drawn = all.map((fact, i) => (
    <OneFact
      key={fact.id}
      {...fact}
      first={i === 0}
      end={i === all.length - 1 && note === undefined ? end : undefined}
      last={i === all.length - 1}
    />
  ));
  if (note !== undefined) {
    return (
      <div className="holds-ring overflow-x-clip flex flex-wrap items-baseline wrap-anywhere text-soft">
        {after > 0 && <span className="max-w-full">{drawn.slice(0, after)}</span>}
        <span className="flex max-w-full min-w-0 flex-auto flex-wrap items-baseline">
          {drawn.slice(after)}
          <Note says={note} end={end} />
        </span>
      </div>
    );
  }
  // No paragraph, since what ends it can open facts of its own
  return (
    <div className="holds-ring overflow-x-clip wrap-anywhere text-soft">
      {drawn.slice(0, after)}
      {after === 0 ? drawn : <span className="inline-block max-w-full">{drawn.slice(after)}</span>}
    </div>
  );
}

/** It never moves anything into another line. */
const Note = ({ says, end }: { says: string; end: ReactNode }) => (
  <span className="flex min-w-0 flex-auto items-baseline">
    <span className="fits-or-hides">
      <span className="flex items-baseline">
        <Between />
        <span className="cut-short">{says}</span>
      </span>
    </span>
    <span className="flex-none">{end}</span>
  </span>
);

/**
 * Stands in the room that the fact before leaves, and has none of its own. At the start of a line that is outside of it, and
 * cut off there. No line can end between it and what follows.
 */
const Before = () => (
  <span aria-hidden className="whitespace-nowrap">
    <span className="inline-block w-0">
      <span className="relative -left-3 inline-block w-3 text-center">·</span>
    </span>
    {'\u2060'}
  </span>
);

type OneFactProps = Fact & { first: boolean; last: boolean; end: ReactNode };

function OneFact({ name, value, goesOn, first, last, end }: OneFactProps) {
  const room = last ? '' : 'pr-3';
  if (goesOn === true)
    return (
      <span className={room}>
        {!first && <Before />}
        {value}
        {end}
      </span>
    );
  return (
    <span className={`inline-flex max-w-full items-baseline ${room}`}>
      {!first && <Before />}
      <span className="cut-short holds-ring">
        {name !== undefined && `${name} `}
        {value}
      </span>
      {end !== undefined && <span className="flex-none">{end}</span>}
    </span>
  );
}

export interface FootProps extends LineProps {
  status?: ComponentProps<typeof Status>;
  /** What the status is about, such as a stage. */
  about?: string;
  pills?: readonly ComponentProps<typeof Pill>[];
}

/** Whether there is anything to say. A guide that no user has says nothing. */
export const hasFacts = ({ status, about, pills = [], facts, at }: FootProps): boolean =>
  [status, about, at].some((one) => one !== undefined) || pills.length + facts.length > 0;

export function Foot({ status, about, pills, ...line }: FootProps) {
  return (
    <div className="grid gap-2 text-1">
      {(status ?? about) !== undefined && (
        <div className="flex flex-wrap items-baseline">
          {status && <Status {...status} />}
          {about !== undefined && (
            <span className="text-soft">
              <Between />
              {about}
            </span>
          )}
        </div>
      )}
      {pills && pills.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {pills.map((pill) => (
            <Pill key={`${pill.group.name} ${pill.name}`} {...pill} />
          ))}
        </div>
      )}
      {(line.facts.length > 0 || line.at !== undefined) && <QuietLine {...line} />}
    </div>
  );
}
