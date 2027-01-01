/** Stands in the place of a file or a picture until it is there. A part of the interface has a `Skeleton` instead. */
import { createContext, use, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { FADE } from './fade.ts';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';

/** `quiet` until it has taken a moment, then `seen`, so what comes before that shows no ring and has nothing to fade from. `long` once that has shown enough to be no blink. */
type Phase = 'quiet' | 'seen' | 'long' | 'leaving' | 'gone';
export const MOMENT = 250;
const SHOWN = 500;

interface Next {
  to: Phase;
  after: number;
}
type Steps = Readonly<Partial<Record<Phase, Next>>>;

const GONE: Next = { to: 'gone', after: FADE };
const AT_ONCE: Next = { to: 'gone', after: 0 };
const LEAVES: Next = { to: 'leaving', after: 0 };
const LONG: Next = { to: 'long', after: SHOWN };
const COMING: Steps = {
  quiet: { to: 'seen', after: MOMENT },
  seen: LONG,
  leaving: GONE,
  gone: { to: 'quiet', after: 0 },
};
const HERE: Steps = { quiet: AT_ONCE, seen: LONG, long: LEAVES, leaving: GONE };
/** An icon alone is no blink, so it leaves at once. */
const HERE_SMALL: Steps = { ...HERE, seen: LEAVES };

/** How far the last one in a place got. */
class Last {
  #phase: Phase = 'quiet';
  #since = performance.now();
  readonly phase = () => this.#phase;
  /** For how long it has been in that, so the next one doesn't wait all of it again. */
  readonly age = () => performance.now() - this.#since;
  readonly keep = (phase: Phase) => {
    if (phase !== this.#phase) this.#since = performance.now();
    this.#phase = phase;
  };
}
const LastContext = createContext<Last | null>(null);

/**
 * Around a place where one `Loading` can follow another, such as that of a file on that of its type. The ring goes on then.
 * One inside another is the same place.
 */
export function LoadingPlace({ children }: { children: ReactNode }) {
  const around = use(LastContext);
  const [own] = useState(() => new Last());
  const last = around ?? own;
  return <LastContext value={last}>{children}</LastContext>;
}

function usePhase(loading: boolean, small: boolean) {
  const last = small ? null : use(LastContext); // a small one is of something beside the file
  const [phase, setPhase] = useState<Phase>(() => (loading ? (last?.phase() ?? 'quiet') : 'gone'));
  useEffect(() => last?.keep(phase), [last, phase]);
  const steps = loading ? COMING : small ? HERE_SMALL : HERE;
  const { to, after = 0 } = steps[phase] ?? {};
  useEffect(() => {
    const timer = to && setTimeout(() => setPhase(to), after - (last?.age() ?? 0));
    return () => clearTimeout(timer);
  }, [last, to, after]);
  return phase;
}

interface Props {
  loading: boolean;
  /** What is coming. */
  icon: IconName;
  /** Only the icon, where there is little room. */
  small?: boolean;
  /** How large the icon is. */
  size?: 2 | 3;
  /** Leaves what is under it in sight. */
  clear?: boolean;
  /** How much is here, from 0 to 1. It shows only when it goes on for long. */
  share?: number;
  /** In the place of the icon, such as a small picture of what is coming. */
  children?: ReactNode;
}

/** It lies over the place of what is coming, in the color of that place, and once its ring was seen it fades away from it. */
export function Loading({ loading, icon, small = false, size = 3, clear = false, share, children }: Props) {
  const phase = usePhase(loading, small);
  if (phase === 'gone') return null;
  const isSeen = phase === 'seen' || phase === 'long';
  const counts = phase === 'long' && share !== undefined && share < 1;
  return (
    <div
      aria-busy={loading}
      className={`all-in-one pointer-events-none absolute inset-0 text-soft ${clear ? '' : 'bg-inherit'} ${fades(phase !== 'leaving')}`}
    >
      {children}
      {!small && <Ring isSeen={isSeen}>{share !== undefined && <Percent share={share} isSeen={counts} />}</Ring>}
      {children === undefined && (
        <span className={`flex ${size === 2 ? 'icon-2' : 'icon-3'} ${fades(isSeen && !counts)}`}>
          <Icon name={icon} size={size} />
        </span>
      )}
      <output className="sr-only">{isSeen && !small && 'Loading'}</output>
    </div>
  );
}

const fades = (isThere: boolean) =>
  `transition-opacity duration-fade motion-reduce:transition-none ${isThere ? '' : 'opacity-none'}`;

const Ring = ({ isSeen, children }: { isSeen: boolean; children: ReactNode }) => (
  <span className={`all-in-one size-ring rounded-full bg-label-name text-1 text-ink tabular-nums ${fades(isSeen)}`}>
    <span aria-hidden className="h-control-3 w-control-3 spinner" />
    {children}
  </span>
);

const Percent = ({ share, isSeen }: { share: number; isSeen: boolean }) => (
  <span aria-hidden className={fades(isSeen)}>
    {Math.floor(share * 100)}%
  </span>
);

/** In the place of an icon while what stands beside it goes on. */
export const Turning = () => <span aria-hidden className="block flex-none turning" />;

interface ComingProps extends Pick<ComponentProps<typeof Loading>, 'icon'> {
  file: { preview: string | null; width?: number | undefined; height?: number | undefined };
  loading: boolean;
  share?: number | undefined;
  /** The class of what lies behind the picture, when that is see-through. */
  behind?: string | undefined;
}

/** Stands in the place of a file until that is there: its small picture, or the icon of what is coming. The picture is no larger than the file will be. One without a size fills its place, and so does its picture. */
export function Coming({ file: { preview, width, height }, loading, share, icon, behind = '' }: ComingProps) {
  const size = width === undefined ? 'size-full' : 'max-h-full max-w-full';
  return (
    <Loading loading={loading} icon={icon} {...(share !== undefined && { share })}>
      {preview === null ? undefined : (
        <img src={preview} alt="" width={width} height={height} className={`object-contain ${size} ${behind}`} />
      )}
    </Loading>
  );
}
