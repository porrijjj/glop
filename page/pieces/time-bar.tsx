/** How far something is that plays: a plain bar, or the wave of a sound. Drag it to go somewhere else. */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { sayClock } from './clock.ts';

interface Stretch {
  from: number;
  until?: number;
}

/** A comment about a moment or a stretch. */
export interface Mark extends Stretch {
  id: string;
  chosen: boolean;
  /** Its number, which stands at its start. */
  pin: ReactNode;
}

interface Props {
  /** How long it is, or 0 until somebody knows. */
  seconds: number;
  /** Tells the moment, at once and then many times a second. Gives back how to stop. */
  follow: (told: (seconds: number) => void) => () => void;
  seek: (seconds: number) => void;
  /** After letting go, such as playing from there. */
  letGo?: () => void;
  marks?: readonly Mark[];
  /** What to do with a click or a stretch. Nobody is pointing without it. */
  point?: (from: number, until?: number) => void;
  /** How loud a sound is all along, each from 0 to 1. */
  wave?: readonly number[];
  /** On a card, where it is only clicked, so a finger on it still scrolls the page. */
  small?: boolean;
}

const NONE: readonly Mark[] = [];
const fine = (seconds: number) => Math.round(seconds * 1000) / 1000;
/** Anything shorter than this share of the whole was a click. */
const SHORT = 0.01;
/** One press of an arrow goes this share of the whole. */
const STEP = 0.02;

export function TimeBar({ seconds, follow, seek, letGo, marks = NONE, point, wave, small = false }: Props) {
  const { bar, press } = useMoment({ seconds, follow, seek });
  const { draft, ...hand } = useHand({ seconds, seek, letGo, point });
  const click = ({ currentTarget, clientX }: { currentTarget: HTMLElement; clientX: number }) => {
    if (seconds > 0) seek(shareAt(currentTarget, clientX) * seconds);
    letGo?.();
  };
  const does = small
    ? { onClick: click }
    : { ...hand, ...(!wave && { ...SLIDER, 'aria-valuemax': seconds, onKeyDown: press }) };
  const there = seconds > 0 ? marks : NONE;
  return (
    <div
      {...(small && { 'aria-hidden': true })}
      {...(wave && !small && { role: 'group', 'aria-label': 'Waveform' })}
      className={`flex-1 ${wave ? 'h-full' : 'h-control-1'} ${small ? 'above' : 'relative'}`}
    >
      <div
        ref={bar}
        {...does}
        className={`relative size-full ${small ? '' : 'touch-none'} ${point ? 'cursor-crosshair rounded-2 bg-blue-wash' : 'cursor-pointer'}`}
      >
        {wave ? <Wave wave={wave} /> : <Line />}
        {draft && <Stretched {...draft} seconds={seconds} look="bg-stretch" />}
        {there.map((mark) => (
          <Marked key={mark.id} mark={mark} seconds={seconds} />
        ))}
      </div>
      {/* Beside it, since nothing in a slider can be pressed by itself */}
      {there.map(({ id, chosen, from, pin }) => (
        <span key={id} className={`time-pin ${chosen ? 'z-above' : ''}`} style={own('--at', percent(from / seconds))}>
          {pin}
        </span>
      ))}
    </div>
  );
}

const SLIDER = {
  role: 'slider',
  tabIndex: 0,
  'aria-label': 'Playback position',
  'aria-valuemin': 0,
  'aria-valuenow': 0,
};

/** Keeps the bar at the moment without drawing it again, and goes on from there with the arrows. */
function useMoment({ seconds, follow, seek }: Pick<Props, 'seconds' | 'follow' | 'seek'>) {
  const bar = useRef<HTMLDivElement>(null);
  const moment = useRef(0);
  useEffect(
    () =>
      follow((now) => {
        moment.current = now;
        const { current } = bar;
        current?.style.setProperty('--now', String(seconds > 0 ? now / seconds : 0));
        if (current?.role !== 'slider') return;
        current.ariaValueNow = now.toFixed(2);
        current.ariaValueText = sayClock(now);
      }),
    [follow, seconds],
  );
  const press = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -STEP, ArrowRight: STEP }[event.key];
    if (step === undefined || seconds === 0) return;
    event.preventDefault();
    seek(Math.max(0, Math.min(seconds, moment.current + step * seconds)));
  };
  return { bar, press };
}

const Line = () => (
  <>
    <i className="time-line" />
    <i className="time-line time-passed" />
  </>
);

function shareAt(bar: HTMLElement, clientX: number) {
  const { left, width } = bar.getBoundingClientRect();
  return Math.max(0, Math.min(1, (clientX - left) / width));
}

/** Dragging goes there, and while somebody is pointing it marks a stretch. */
function useHand({
  seconds,
  seek,
  letGo,
  point,
}: Pick<Props, 'seconds' | 'seek'> & { [One in 'letGo' | 'point']: Props[One] | undefined }) {
  const from = useRef<number>(null);
  const [draft, setDraft] = useState<Stretch>();
  const at = ({ currentTarget, clientX }: PointerEvent<HTMLElement>) => shareAt(currentTarget, clientX) * seconds;
  const stretchTo = (to: number) => ({
    from: Math.min(from.current ?? to, to),
    until: Math.max(from.current ?? to, to),
  });
  const stop = () => {
    from.current = null;
    setDraft(undefined);
  };
  return {
    draft,
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (seconds === 0 || event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      from.current = at(event);
      if (point) setDraft(stretchTo(from.current));
      else seek(from.current);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (from.current === null) return;
      if (point) setDraft(stretchTo(at(event)));
      else seek(at(event));
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      if (from.current === null) return;
      const to = at(event);
      const { from: start, until } = stretchTo(to);
      stop();
      if (!point) letGo?.();
      else if (until - start > seconds * SHORT) point(fine(start), fine(until));
      else point(fine(to));
    },
    onPointerCancel: stop,
  };
}

/** A number the look of a piece works with. */
const own = (name: `--${string}`, value: string | number): CSSProperties => ({ [name]: value });
const percent = (share: number) => `${share * 100}%`;
/** The least one can see of a stretch, as a share of the whole. */
const SEEN = 0.003;

const Stretched = ({ from, until = from, seconds, look }: Stretch & { seconds: number; look: string }) => (
  <i
    className={`time-stretch ${look}`}
    style={{ left: percent(from / seconds), width: percent(Math.max(SEEN, (until - from) / seconds)) }}
  />
);

const Marked = ({ mark: { chosen, from, until }, seconds }: { mark: Mark; seconds: number }) =>
  until === undefined ? (
    <i className={`time-moment ${chosen ? 'bg-mark' : 'bg-blue'}`} style={{ left: percent(from / seconds) }} />
  ) : (
    <Stretched from={from} until={until} seconds={seconds} look={chosen ? 'bg-mark-wash' : 'bg-stretch'} />
  );

/** About how wide one bar of a wave is, with the room after it. */
const BAR = 4;
/** The lowest a bar gets, as a share of the height and in pixels. */
const LEAST = 0.04;
const THICK = 2;

/** As many bars as there is room for, each as high as the loudest moment it stands for. */
function draw(wave: readonly number[], { wide, high }: { wide: number; high: number }) {
  const count = Math.max(1, Math.min(wave.length, Math.round(wide / BAR)));
  const start = (i: number) => (i * (wide + 1)) / count;
  const at = (i: number) => Math.floor((i * wave.length) / count);
  const bars = Array.from({ length: count }, (_, i) => {
    const tall = Math.max(THICK, Math.max(LEAST, ...wave.slice(at(i), at(i + 1))) * high);
    const [left, right] = [Math.round(start(i)), Math.round(start(i + 1) - 1)];
    const [top, bottom] = [Math.round((high - tall) / 2), Math.round((high + tall) / 2)];
    return `M${left} ${top}H${right}V${bottom}H${left}Z`;
  });
  return { count, path: bars.join('') };
}

function Wave({ wave }: { wave: readonly number[] }) {
  const place = useRef<SVGSVGElement>(null);
  const [room, setRoom] = useState({ wide: 0, high: 0 });
  useEffect(() => {
    // It says how large each is, so a page with hundreds of waves is laid out once
    const sizes = new ResizeObserver(([entry]) => {
      if (entry) setRoom({ wide: entry.contentRect.width, high: entry.contentRect.height });
    });
    if (place.current) sizes.observe(place.current);
    return () => sizes.disconnect();
  }, []);
  const { count, path } = useMemo(() => draw(wave, room), [wave, room]);
  return (
    <svg ref={place} className="absolute inset-0 block size-full text-soft" style={own('--bars', count)} aria-hidden>
      <path d={path} className="wave" />
      <path d={path} className="wave-passed" />
    </svg>
  );
}
