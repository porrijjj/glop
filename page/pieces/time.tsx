interface Props {
  /** A moment, or only a day. */
  at: string;
  /** `clock` leaves out the day, for places under a heading that says it. */
  how?: 'clock';
}

const DAY = /^\d{4}-\d{2}-\d{2}$/u;

/** A day has no time and a moment has both. The year is there when it isn't this one. */
function toWords(at: string, how: Props['how']) {
  const isDay = DAY.test(at);
  const date = new Date(isDay ? `${at}T00:00` : at);
  const year = date.getFullYear() === new Date().getFullYear() ? {} : ({ year: 'numeric' } as const);
  const day = how === 'clock' ? {} : ({ month: 'short', day: 'numeric', ...year } as const);
  const clock = isDay ? {} : ({ hour: 'numeric', minute: '2-digit' } as const);
  return { short: date.toLocaleString(undefined, { ...day, ...clock }), long: date.toLocaleString() };
}

export function Time({ at, how }: Props) {
  const { short, long } = toWords(at, how);
  return (
    <time dateTime={at} title={long} className="tabular-nums">
      {short}
    </time>
  );
}
