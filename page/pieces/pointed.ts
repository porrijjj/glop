/** Says while somebody points at the card or the tile that something stands in, so it can come alive. */
import { useEffect, useState, type RefObject } from 'react';

/** Passing over many of them wakes none. */
const MOMENT = 80;

export function usePointed(of: RefObject<Element | null>): boolean {
  const [pointed, setPointed] = useState(false);
  useEffect(() => {
    const around = of.current?.closest('article, figure');
    const left = new AbortController();
    let soon: ReturnType<typeof setTimeout> | undefined;
    const enter = () => {
      soon = setTimeout(() => setPointed(true), MOMENT);
    };
    const leave = () => {
      clearTimeout(soon);
      setPointed(false);
    };
    around?.addEventListener('pointerenter', enter, left);
    around?.addEventListener('pointerleave', leave, left);
    return () => {
      clearTimeout(soon);
      left.abort();
    };
  }, [of]);
  return pointed;
}
