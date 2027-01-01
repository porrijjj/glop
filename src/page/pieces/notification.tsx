/** The lines of Notifications: what takes a while, and what has happened. A toast says the same as one of those. */
import type { ReactNode } from 'react';
import { Icon } from './icon.tsx';
import { Turning } from './loading.tsx';
import { Share } from './progress.tsx';
import { Time } from './time.tsx';

export interface Told {
  title: string;
  /** What it happened to, with a line of its own that leads there. */
  about?: { readonly name: string; readonly href: string; readonly onClick: () => void } | undefined;
  says?: string | undefined;
}

export const ToldWords = ({ title, about, says }: Told) => (
  <>
    <p className="font-2">{title}</p>
    {about && (
      <p className="truncate">
        <a href={about.href} onClick={about.onClick} className="text-blue underline">
          {about.name}
        </a>
      </p>
    )}
    {says !== undefined && <p className="text-soft">{says}</p>}
  </>
);

const Row = ({ sign, children }: { sign: ReactNode; children: ReactNode }) => (
  <li className="flex gap-2 text-2">
    <span className="mt-hair flex flex-none">{sign}</span>
    <div className="grid min-w-0 flex-1 gap-1 wrap-anywhere">{children}</div>
  </li>
);

const Small = ({ children }: { children: ReactNode }) => <p className="text-1 text-soft">{children}</p>;

interface GoesOnProps extends Pick<Told, 'title' | 'says'> {
  /** From 0 to 1, when that is known. */
  share?: number | undefined;
}

export const GoesOn = ({ title, says, share }: GoesOnProps) => (
  <Row sign={<Turning />}>
    <p className="font-2">{title}</p>
    {share !== undefined && <Share wide value={share} name={title} />}
    {says !== undefined && <Small>{says}</Small>}
  </Row>
);

interface HappenedProps extends Told {
  at: string;
  isProblem: boolean;
}

export const Happened = ({ at, isProblem, ...told }: HappenedProps) => (
  <Row sign={<Icon name={isProblem ? 'warning' : 'check'} className={isProblem ? 'text-amber' : 'text-soft'} />}>
    <ToldWords {...told} />
    <Small>
      <Time at={at} />
    </Small>
  </Row>
);
