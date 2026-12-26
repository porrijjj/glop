/** Says when something comes near the screen, so what takes much memory is only there while somebody can see it. */
import { useEffect, useState, type RefObject } from 'react';

/** A little before it is in sight, so it is there in time. */
const BEFORE = '300px';

export function useNear(of: RefObject<Element | null>): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!of.current) return () => {};
    const seen = new IntersectionObserver((rows) => setNear(rows.at(-1)?.isIntersecting === true), {
      scrollMargin: BEFORE,
    });
    seen.observe(of.current);
    return () => seen.disconnect();
  }, [of]);
  return near;
}
