import type { ReactNode } from 'react';

/** A link out of Glopper, which opens beside it and says where it goes when you point at it. */
export const WebLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" title={href} className="text-blue underline">
    {children}
  </a>
);
