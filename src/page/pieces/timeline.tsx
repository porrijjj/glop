/** What happened, newest first, under a heading for each day. */
import type { ComponentProps, ReactNode } from 'react';
import { chosenIf } from './chosen.ts';
import { EventLine, type EventLineProps } from './event-line.tsx';
import { RowPicture } from './row.tsx';
import { fillOf, type Tone } from './tone.ts';

/** The day, with its year, since a log goes back far. */
export function DayHeading({ day, first }: { day: string; first: boolean }) {
  const words = new Date(`${day}T00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return <h4 className={`pb-3 text-3 font-3 ${first ? '' : 'pt-6'}`}>{words}</h4>;
}

interface PlaceProps {
  /** The color of where the thing stood then, and what that is called. */
  dot: Tone & { name?: string };
  /** The last of its day, where the line ends. */
  last: boolean;
  children: ReactNode;
}

/** The place of an event on the line of its day. A comment stands in it as it does beside its file. */
export function EventPlace({ dot: { name, ...tone }, last, children }: PlaceProps) {
  return (
    <div className={`event wrap-anywhere ${last ? '' : 'event-goes-on pb-5'}`}>
      <span
        {...(name === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': name, title: name })}
        className={`event-dot ${tone.hollow === true ? 'event-dot-hollow' : ''} ${fillOf(tone)}`}
      />
      {children}
    </div>
  );
}

interface Props extends Omit<PlaceProps, 'children'>, Omit<EventLineProps, 'how'> {
  /** In a log of many, the record it is about. */
  about?: {
    name: string;
    record?: { id: string; href: string; onClick: () => void };
    picture: ComponentProps<typeof RowPicture>;
  };
  /** Who wrote it, in the log of one record. */
  title?: ReactNode;
  /** What happened, when more follows. */
  says?: ReactNode;
  /** What was written, and its files and results. */
  children?: ReactNode;
  /** What can be done with what was written. */
  bar?: ReactNode;
  /** It is the one that somebody came for. */
  chosen?: boolean;
  /** What it asks, what others chose for it, and what somebody replies to it. */
  under?: ReactNode;
}

export function Event({ dot, last, about, title, says, children, bar, chosen, under, ...line }: Props) {
  const canDo = Boolean(bar);
  const hasMore = says !== undefined || children !== undefined;
  return (
    <EventPlace dot={dot} last={last}>
      <div
        {...(canDo && { tabIndex: -1 })}
        {...chosenIf(chosen, `${about ? 'event-about' : ''} ${canDo ? 'has-bar' : ''}`)}
      >
        {bar}
        {about ? <About {...about} /> : title !== undefined && <strong className="block text-3 font-3">{title}</strong>}
        {says !== undefined && <p className="text-soft">{says}</p>}
        {children}
        <div className={`text-2 ${hasMore ? 'mt-1' : ''}`}>
          <EventLine {...line} how="clock" />
        </div>
        {under}
      </div>
    </EventPlace>
  );
}

/** Its picture and its name are one link. */
const About = ({ name, record, picture }: NonNullable<Props['about']>) => {
  const inside = (
    <>
      <span className="event-picture">
        <span inert className="contents">
          <RowPicture {...picture} />
        </span>
      </span>
      {name}
    </>
  );
  return (
    <strong className="block text-3 font-3">
      {record === undefined ? (
        inside
      ) : (
        <a href={record.href} onClick={record.onClick} data-glance={record.id} className="hover:underline">
          {inside}
        </a>
      )}
    </strong>
  );
};
