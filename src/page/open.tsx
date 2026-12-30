import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { connect, ConnectionContext } from './data/connection.ts';
import { reach } from './data/reach.ts';
import { App } from './pages/app.tsx';
import { Telling } from './pages/telling.tsx';
import { ReachContext } from './pieces/again.ts';
import { InTextContext } from './pieces/emoji.tsx';
import { drawInText } from './views/reactions.tsx';

/** Draws the page in here, with what Glopper answers at this address. Gives back how to close it. */
export function openPage(page: Element, calls: string) {
  const connection = connect(calls);
  const root = createRoot(page);
  root.render(
    <StrictMode>
      <QueryClientProvider client={connection.queries}>
        <ConnectionContext value={connection}>
          <ReachContext value={reach}>
            <InTextContext value={drawInText}>
              <App />
            </InTextContext>
            <Telling />
          </ReachContext>
        </ConnectionContext>
      </QueryClientProvider>
    </StrictMode>,
  );
  return () => {
    root.unmount();
    connection.queries.clear();
    void connection.close();
  };
}
