import { sayDate } from './dates.ts';

interface Props {
  /** A moment, or only a day. */
  at: string;
  /** `clock` leaves out the day, for places under a heading that says it. */
  how?: 'clock';
}

/** Pointing at one says all of it, which `titles.ts` does for the whole page. */
export const Time = ({ at, how }: Props) => (
  <time dateTime={at} className="tabular-nums">
    {sayDate(at, how === 'clock')}
  </time>
);
