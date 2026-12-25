import type { ReactNode } from 'react';

/** Around whatever an extension draws. So its own look counts in here, and nowhere else. */
export const DrawnBy = ({ extension, children }: { extension: string; children: ReactNode }) => (
  <span data-drawn-by={extension} className="contents">
    {children}
  </span>
);
