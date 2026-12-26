import type { ReactNode } from 'react';

/** One sentence in place of what isn't there. `alone` is where a file would fill the place. */
export const Says = ({ children, alone = false }: { children: ReactNode; alone?: boolean }) => (
  <p className={`px-4 text-center wrap-anywhere text-soft ${alone ? 'says-alone' : 'py-6'}`}>{children}</p>
);
