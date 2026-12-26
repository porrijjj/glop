/** What the page shows while there is no project to show: why, and the way to one, in the middle of the window. */
import type { ReactNode } from 'react';
import { useOpening } from '#page/data/projects.ts';
import { InFolder, Projects } from './projects.tsx';

export function Start({ children }: { children: ReactNode }) {
  const opening = useOpening();
  return (
    <main className="keeps-place flex min-h-0 flex-1 overflow-auto px-side py-6">
      <div className="m-auto grid w-glance max-w-full gap-4 text-2 font-2">
        <p className="text-center wrap-anywhere text-soft">{children}</p>
        <InFolder {...opening} isStart />
        <Projects pick={opening.pick} />
      </div>
    </main>
  );
}
