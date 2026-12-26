/** What the page shows while there is no project to show: why, and the way to one. */
import type { ReactNode } from 'react';
import { Says } from '#page/pieces/says.tsx';
import { Projects } from './projects.tsx';

export const Start = ({ children }: { children: ReactNode }) => (
  <main className="keeps-place min-h-0 flex-1 overflow-auto px-side pt-4 pb-6">
    <div className="mx-auto w-glance max-w-full text-2 font-2">
      <Says>{children}</Says>
      <Projects />
    </div>
  </main>
);
