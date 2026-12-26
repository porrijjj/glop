/** The page from its code instead of as it was built, so that it changes as soon as its code does. */
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import type { Page } from '#ways/page.ts';
import { own } from './own.ts';

let vite: ViteDevServer | undefined;

export const page: Page = {
  send: (request, response) => vite?.middlewares(request, response),
  hasSockets: true,
  draws: (extension) => own.some(({ id }) => id === extension),
};

/** Until then the page isn't there. Gives what ends it. */
export async function startVite(server: Server) {
  const started = await createServer({
    configFile: resolve(import.meta.dirname, '../src/page/vite.config.ts'),
    server: { middlewareMode: true, ws: { server } },
  });
  vite = started;
  return () => started.close();
}
