/** What was found, a row for each, in groups that open. */
import type { ComponentProps, ReactNode } from 'react';
import { Fold } from './fold.tsx';
import { Status } from './status.tsx';

type Folding = Pick<ComponentProps<typeof Fold>, 'open' | 'onFold'>;

interface GroupProps extends Folding {
  name: string;
  count: number;
  /** The first has no line above it. */
  first: boolean;
  /** How its name looks, such as a status. */
  look?: ReactNode;
  children: ReactNode;
}

/** Things to read under one heading, such as all that failed, or what a reviewer saw. */
export const Findings = ({ name, count, first, look, children, ...fold }: GroupProps) => (
  <section aria-label={name} className={`pt-2 pb-4 ${first ? '' : 'border-t border-line'}`}>
    <h3 className="-ml-1 flex text-3 font-2">
      <Fold {...fold} name={name}>
        <span className="flex items-baseline gap-2">
          {look === undefined ? name : <span className="font-3">{look}</span>}
          <span className="text-1 font-1 text-soft">{count}</span>
        </span>
      </Fold>
    </h3>
    {fold.open && <div className="findings pt-2">{children}</div>}
  </section>
);

interface FindingProps {
  name: string;
  /** How its name looks, such as a pill. */
  look?: ReactNode;
  /** What it is about, and all of that when it was too much to say here. */
  of?: { says: string; all?: string };
  /** How it is decided, always on a line of its own. */
  how?: string;
  /** What was found, in one line until it is open. */
  says?: ReactNode;
  /** Left out when nothing is behind it, and then it is only read. */
  fold?: Folding;
  /** What is behind it says all of it, so its own words go while it is open. */
  instead?: boolean;
  children?: ReactNode;
}

export function Finding({ name, look = name, of, how, says, fold, instead = false, children }: FindingProps) {
  const open = fold?.open === true;
  return (
    <article className={`finding rounded-2 text-3 ${fold ? 'hover:bg-sunk' : ''}`}>
      <h4 className="flex flex-wrap content-start items-baseline gap-x-2 font-3">
        {fold ? (
          <Fold {...fold} name={name} row>
            {look}
          </Fold>
        ) : (
          look
        )}
        {of && (
          <span title={of.all} className="above text-1 font-1 text-soft">
            {of.says}
          </span>
        )}
        {how !== undefined && <span className="above basis-full text-1 font-1 text-soft">{how}</span>}
      </h4>
      {!(open && instead) && (
        <div className={`${open ? '' : 'text-soft'} ${fold && !open ? 'line-clamp-closed self-start' : ''}`}>
          {says}
        </div>
      )}
      {open && <div className="finding-more pt-1 pb-2 text-2">{children}</div>}
    </article>
  );
}

interface ResultProps {
  /** Said where there are several, or where nothing else says it. */
  outcome?: ComponentProps<typeof Status>;
  about?: ReactNode;
  says?: ReactNode;
  /** Its files. */
  children?: ReactNode;
}

/** One result, behind its row or behind a review. */
export const Result = ({ outcome, about, says, children }: ResultProps) => (
  <div className="mt-4 text-2 first:mt-0">
    {(outcome ?? about) !== undefined && (
      <p className="flex items-baseline gap-3">
        {outcome && <Status {...outcome} />}
        {about !== undefined && <span className="text-soft">{about}</span>}
      </p>
    )}
    {says}
    {children !== undefined && <div className="mt-2 grid gap-3">{children}</div>}
  </div>
);
