/**
 * Answers the page while we work on it, so that it changes as soon as its code does. `glop open` in a project then uses this
 * one. It takes GLOP_HOME, as the command does.
 *
 *     npm run serve
 */
import { resolve } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import { finding } from '#backend/extensions/file-types.ts';
import { keepServing } from '#ways/keep-serving.ts';
import { home } from './home.ts';
import { own } from './own.ts';

let vite: ViteDevServer | undefined;
const glop = await keepServing({
  home,
  finds: finding(home, own),
  page: {
    send: (request, response) => vite?.middlewares(request, response),
    hasSockets: true,
    draws: (extension) => own.some(({ id }) => id === extension),
  },
  rest: Infinity,
});
if (glop) {
  vite = await createServer({
    configFile: resolve(import.meta.dirname, '../src/page/vite.config.ts'),
    server: { middlewareMode: true, ws: { server: glop.server } },
  });
  console.log('Now run glop open in a project.');
  await glop.over;
  await vite.close();
} else console.log('Another glop is already serving the dashboard, so close the dashboard first, or stop it.');
