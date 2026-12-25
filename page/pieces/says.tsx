import type { ReactNode } from 'react';

/** One sentence in place of what isn't there. */
export const Says = ({ children }: { children: ReactNode }) => (
  <p className="px-4 py-6 text-center text-soft">{children}</p>
);
