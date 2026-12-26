/** A day or a moment in words, in the language of the browser. */

const DAY = /^\d{4}-\d{2}-\d{2}$/u;

// Each is made once, since making one takes far longer than using it
const makes = (options: Intl.DateTimeFormatOptions) => {
  let made: Intl.DateTimeFormat | undefined;
  return () => (made ??= new Intl.DateTimeFormat(undefined, options));
};
const day = { month: 'short', day: 'numeric' } as const;
const clock = { hour: 'numeric', minute: '2-digit' } as const;
const year = { year: 'numeric' } as const;
const whole = { ...year, month: 'numeric', day: 'numeric' } as const;
const forms = {
  day: makes(day),
  dayOfYear: makes({ ...day, ...year }),
  moment: makes({ ...day, ...clock }),
  momentOfYear: makes({ ...day, ...clock, ...year }),
  clock: makes(clock),
  wholeDay: makes(whole),
  wholeMoment: makes({ ...whole, ...clock, second: '2-digit' }),
};

/** What can't be read as a date stays as it is written. */
function say(at: string, formOf: (date: Date, isDay: boolean) => keyof typeof forms) {
  const isDay = DAY.test(at);
  const date = new Date(isDay ? `${at}T00:00` : at);
  return Number.isNaN(date.getTime()) ? at : forms[formOf(date, isDay)]().format(date);
}

/** A day has no time and a moment has both, or only the time under a heading that says the day. The year is there when it isn't this one. */
export const sayDate = (at: string, onlyClock: boolean) =>
  say(at, (date, isDay) => {
    if (onlyClock && !isDay) return 'clock';
    const isNow = date.getFullYear() === new Date().getFullYear();
    if (isDay) return isNow ? 'day' : 'dayOfYear';
    return isNow ? 'moment' : 'momentOfYear';
  });

/** All of it. */
export const sayWhole = (at: string) => say(at, (_, isDay) => (isDay ? 'wholeDay' : 'wholeMoment'));
