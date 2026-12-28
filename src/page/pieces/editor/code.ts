/** Loads the code of the box the first time somebody writes, since most of the time nobody does. */
import { useEffect, useRef, useState } from 'react';
import type * as Opened from './open.ts';

type Code = typeof Opened;
let code: Code | undefined;
let loading: Promise<void> | undefined;

async function get() {
  try {
    code = await import('./open.ts');
  } catch {
    loading = undefined; // it asks again the next time
  }
}

/** None until it is there. `isComing` is whether to wait for it, since there are words that look different with it. */
export function useCode(hasWords: boolean) {
  const [there, setThere] = useState(code);
  const [isComing, setComing] = useState(hasWords && !code);
  const isComposing = useRef(false);
  const show = () => {
    if (!isComposing.current) setThere(code);
  };
  const want = async () => {
    await (loading ??= get());
    setComing(false);
    show();
  };
  const wantFirst = useRef(want);
  useEffect(() => {
    if (hasWords) void wantFirst.current();
  }, [hasWords]);
  return {
    there,
    isComing,
    /** Gives whether it is there then. */
    want: async () => {
      await want();
      return code !== undefined;
    },
    /** A word that is being composed, as in Japanese, would be lost with its box. */
    composes: (is: boolean) => {
      isComposing.current = is;
      if (!is) show();
    },
  };
}
