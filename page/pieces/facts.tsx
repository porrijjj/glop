/** The small facts of a record, always last: where it stands, its pills, then quiet text ending with the date. */
import type { ComponentProps, ReactNode } from 'react';
import { Pill } from './pill.tsx';
import { Status } from './status.tsx';
import { Time } from './time.tsx';

const Between = () => (
  <span aria-hidden className="mx-1">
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
  /** Something to press, which has a ring around it while it has the focus, so nothing of it is cut off. */
  whole?: boolean;
}

interface LineProps {
  facts: readonly Fact[];
  /** When it last changed, at the end. */
  at?: string;
  /** Right after the last of them. */
  end?: ReactNode;
}

/** Quiet text, with a dot between any two. What follows a sentence goes on in the next line as one when there is no room beside it. */
export function QuietLine({ facts, at, end }: LineProps) {
  const all: readonly Fact[] = at === undefined ? facts : [...facts, { id: 'at', value: <Time at={at} /> }];
  const after = all.findLastIndex(({ goesOn }) => goesOn === true) + 1;
  const drawn = all.map((fact, i) => (
    <OneFact key={fact.id} {...fact} after={i < all.length - 1 ? <Between /> : end} />
  ));
  // No paragraph, since what ends it can open facts of its own
  return (
    <div className="wrap-anywhere text-soft">
      {drawn.slice(0, after)}
      {after === 0 ? drawn : <span className="inline-block max-w-full">{drawn.slice(after)}</span>}
    </div>
  );
}

function OneFact({ name, value, goesOn, whole = false, after }: Fact & { after: ReactNode }) {
  if (goesOn === true)
    return (
      <span>
        {value}
        {after}
      </span>
    );
  return (
    <span className="inline-flex max-w-full items-baseline">
      <span className={whole ? '' : 'cut-short'}>
        {name !== undefined && `${name} `}
        {value}
      </span>
      <span className="flex-none">{after}</span>
    </span>
  );
}

export interface FootProps extends LineProps {
  status?: ComponentProps<typeof Status>;
  /** What the status is about, such as a stage. */
  about?: string;
  pills?: readonly ComponentProps<typeof Pill>[];
}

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
