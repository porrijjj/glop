/** The page itself, once it is built. */
import { readdirSync } from 'node:fs';
import { open } from 'node:fs/promises';
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import { join, relative } from 'node:path';
import { FOREVER, send } from './send.ts';

/** What answers for the page. */
export interface Page {
  readonly send: (request: IncomingMessage, response: ServerResponse) => unknown;
  /** Whether it also answers sockets, as Vite does to say that its code changed. */
  readonly hasSockets?: true;
}

const START = 'index.html';

/**
 * What the page may load and run: only its own code, and what somebody shows from a website. So nothing that is written in a
 * project or comes from a website can act as the page.
 */
const POLICY = Object.entries({
  'default-src': "'none'",
  // What unpacks the textures of a model writes some of its own code. A script from anywhere else is still refused
  'script-src': "'self' 'unsafe-eval'",
  'worker-src': "'self' blob:",
  'style-src': "'self'",
  'connect-src': "'self' blob: data:",
  'img-src': "'self' https: blob: data:",
  'media-src': "'self' https: blob:",
  'base-uri': "'none'",
  'form-action': "'none'",
  'frame-ancestors': "'none'",
})
  .map((row) => row.join(' '))
  .join('; ');

const ALWAYS: OutgoingHttpHeaders = { 'content-security-policy': POLICY, 'referrer-policy': 'no-referrer' };

/** The page in this folder. Only what is in there now can be asked for. Every file but the first has a name that says what is in it. */
export function builtPage(folder: string): Page {
  const files = new Map(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((one) => one.isFile())
      .map((one) => join(one.parentPath, one.name))
      .map((file) => [`/${relative(folder, file).replaceAll('\\', '/')}`, file]),
  );
  return {
    send: async (request, response) => {
      const { pathname } = new URL(request.url ?? '/', 'http://127.0.0.1');
      const file = files.get(pathname === '/' ? `/${START}` : pathname);
      if (file === undefined) {
        response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('There is nothing here.');
        return;
      }
      const content = await open(file);
      try {
        const kept = file.endsWith(START) ? { 'cache-control': 'no-store' } : FOREVER;
        await send(content, file, request, response, { ...ALWAYS, ...kept });
      } finally {
        await content.close();
      }
    },
  };
}
