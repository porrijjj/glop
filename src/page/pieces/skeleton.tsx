/**
 * Stands where a part of the interface will be, in its shape and size, so nothing moves once that is there. A file or a
 * picture that takes the place of its preview has `Loading` instead.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Entry } from './entry.tsx';
import { MOMENT } from './loading.tsx';

/** When the last one that showed was taken away. One in its place goes on then and doesn't begin anew. */
const last = { gone: -MOMENT };

/** Whether this has gone on for a moment, so what comes at once shows nothing. A skeleton that comes now doesn't wait for another one. */
export function useMoment(isOn: boolean): boolean {
  const [isLong, setLong] = useState(false);
  if (!isOn && isLong) setLong(false);
  useEffect(() => {
    const end = () => {
      last.gone = performance.now();
      setLong(true);
    };
    const timer = isOn ? setTimeout(end, MOMENT) : undefined;
    return () => clearTimeout(timer);
  }, [isOn]);
  return isLong;
}

function useSeen(): boolean {
  const isLong = useMoment(true);
  const [goesOn, setGoesOn] = useState(false);
  const isSeen = isLong || goesOn;
  const was = useRef(false);
  useLayoutEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the one before is only gone now, and this shows before a blank would
    if (performance.now() - last.gone < MOMENT) setGoesOn(true);
    return () => {
      if (was.current) last.gone = performance.now();
    };
  }, []);
  useEffect(() => {
    was.current = isSeen;
  }, [isSeen]);
  return isSeen;
}

interface Props {
  /** Another one beside it says already that something is coming. */
  silent?: boolean;
  /** Made of `SkeletonLine` and `SkeletonBox`, in what will be around the real thing. */
  children: ReactNode;
}

export function Skeleton({ silent = false, children }: Props) {
  const isSeen = useSeen();
  return (
    <div
      aria-busy
      className={`flex-1 transition-opacity duration-fade motion-reduce:transition-none ${isSeen ? '' : 'opacity-none'}`}
    >
      <div aria-hidden inert className="h-full animate-pulse motion-reduce:animate-none">
        {children}
      </div>
      {!silent && <output className="sr-only">{isSeen && 'Loading'}</output>}
    </div>
  );
}

const lengths = { short: 'w-1/5', usual: 'w-1/3', long: 'w-3/5', whole: 'w-full' };

/** A line of words, as high as words are there. */
export const SkeletonLine = ({ length = 'usual' }: { length?: keyof typeof lengths }) => (
  <span className="flex h-lh items-center">
    <span className={`h-2 rounded-1 bg-deep ${lengths[length]}`} />
  </span>
);

/** A few of them, where nobody knows yet what comes. */
export const LinesComing = () => (
  <Skeleton>
    <SkeletonLine length="whole" />
    <SkeletonLine length="whole" />
    <SkeletonLine length="long" />
  </Skeleton>
);

/** The title of a `Section`, which is only as wide as its words. */
export const SkeletonTitle = () => (
  <span className="block w-menu">
    <SkeletonLine length="long" />
  </span>
);

/** Anything else, such as a button. `size` is the class that says how large it is. */
export const SkeletonBox = ({ size }: { size: string }) => <span className={`block rounded-2 bg-deep ${size}`} />;

/** A row of `Entries`. */
export const EntryComing = () => (
  <Entry name={<SkeletonLine />} says={<SkeletonLine length="long" />} quiet={<SkeletonLine length="short" />}>
    <SkeletonBox size="h-control-2 w-share" />
  </Entry>
);
