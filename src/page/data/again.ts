import { useEffect } from 'react';

/** How long until a watch that ended is started again. */
const AGAIN = 2000;

interface Watch {
  readonly status: string;
  readonly reset: () => void;
}

/** Starts a watch again when it has ended, however that came. */
export function useAgain({ status, reset }: Watch): void {
  useEffect(() => {
    const soon = status === 'error' || status === 'idle' ? setTimeout(reset, AGAIN) : undefined;
    return () => clearTimeout(soon);
  }, [status, reset]);
}
