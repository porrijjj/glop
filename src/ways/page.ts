/** The page itself, once it is built. */
import { readdirSync, readFileSync } from 'node:fs';
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { openAt } from '#backend/storage/disk/opened.ts';
import { FOREVER, mediaTypeFor, send } from './send.ts';

/** What answers for the page. */
export interface Page {
  readonly send: (request: IncomingMessage, response: ServerResponse) => unknown;
  /** Whether it also answers sockets, as Vite does to say that its code changed. */
  readonly hasSockets?: true;
  /** Whether it also has what this extension draws files with, as Vite does while that is still no JavaScript. */
  readonly draws?: (extension: string) => boolean;
}

const START = 'index.html';

const written = (policy: Readonly<Record<string, string>>): OutgoingHttpHeaders => ({
  'content-security-policy': Object.entries(policy)
    .map((row) => row.join(' '))
    .join('; '),
  'referrer-policy': 'no-referrer',
});

/**
 * What the page may load and run: only its own code, and what somebody shows from a website. So nothing that is written in a
 * project or comes from a website can act as the page.
 */
const ours = (...scripts: readonly string[]) =>
  written({
    'default-src': "'none'",
    // The second one is for what unpacks a file, which comes with the page and is no script
    'script-src': ["'self' 'wasm-unsafe-eval'", ...scripts].join(' '),
    'worker-src': "'self' blob:",
    'style-src': "'self'",
    'connect-src': "'self' blob: data:",
    'img-src': "'self' https: blob: data:",
    'media-src': "'self' https: blob:",
    // Only the frame around what runs at an address of its own, as in `run-page.ts`
    'frame-src': "'self'",
    'base-uri': "'none'",
    'form-action': "'none'",
    'frame-ancestors': "'none'",
  });
/** Of a worker that writes some of its own code. It gets what it works on from the page, and can't ask anybody for anything. */
const EVAL = written({ 'default-src': "'none'", 'script-src': "'self' 'unsafe-eval'" });
/** Its file says so in its name, as in `unpack.eval.ts`. */
const isEval = (file: string) => /\.eval-[^/\\]+\.js$/u.test(file);
/** What a file with code may do on the page, whoever wrote it. */
export const mayDo = (file: string): OutgoingHttpHeaders => (isEval(file) ? EVAL : ours());

/** Where the page finds what it shares with those who draw files. It is written into the page itself, so a browser only follows it by its fingerprint. */
function sharingIn(page: string): string[] {
  const [, map] = /<script type="importmap">([^]*?)<\/script>/u.exec(page) ?? [];
  return map === undefined ? [] : [`'sha256-${createHash('sha256').update(map).digest('base64')}'`];
}

/** The page in this folder. Only what is in there now can be asked for. Every file but the first has a name that says what is in it. */
export function builtPage(folder: string): Page {
  const files = new Map(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((one) => one.isFile())
      .map((one) => join(one.parentPath, one.name))
      .map((file) => [`/${relative(folder, file).replaceAll('\\', '/')}`, file]),
  );
  const first = ours(...sharingIn(readFileSync(join(folder, START), 'utf8')));
  return {
    send: async (request, response) => {
      const { pathname } = new URL(request.url ?? '/', 'http://127.0.0.1');
      const file = files.get(pathname === '/' ? `/${START}` : pathname);
      if (file === undefined) {
        response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found.');
        return;
      }
      const content = await openAt(file);
      try {
        const headers = file.endsWith(START)
          ? { ...first, 'cache-control': 'no-store' }
          : { ...mayDo(file), ...FOREVER };
        await send(content, mediaTypeFor(file), request, response, headers);
      } finally {
        await content.close();
      }
    },
  };
}
