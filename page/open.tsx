import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { connect, ConnectionContext } from './data/connection.ts';
import { App } from './pages/app.tsx';

/** Draws the page in here, with what glop answers at this address. Gives back how to close it. */
export function openPage(page: Element, calls: string) {
  const connection = connect(calls);
  const root = createRoot(page);
  root.render(
    <StrictMode>
      <QueryClientProvider client={connection.queries}>
        <ConnectionContext value={connection}>
          <App />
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
