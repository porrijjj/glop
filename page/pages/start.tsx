/** What stands in place of a page while there is no project to show: why, and the way to one. */
import type { ReactNode } from 'react';
import type { User } from '#calls/shapes/records.ts';
import { useOpening } from '#page/data/projects.ts';
import { Header } from './header.tsx';
import { StartButtons } from './projects.tsx';

export const Start = ({ you, children }: { you: User; children: ReactNode }) => (
  <>
    <Header you={you} />
    <div className="flex-none border-b border-line" />
    <main className="keeps-place flex min-h-0 flex-1 overflow-auto px-side py-6">
      <div className="m-auto grid w-glance max-w-full gap-4 text-2 font-2">
        <p className="text-center wrap-anywhere text-soft">{children}</p>
        <StartButtons opening={useOpening()} />
      </div>
    </main>
  </>
);
