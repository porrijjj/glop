/**
 * Runs an HTML file of a project, such as a game. Its code can be from anybody, so this has to be as safe as opening the file
 * in a browser. It gets a server of its own, which has nothing but what came with it, and a browser keeps it apart from the
 * page of Glopper.
 *
 * What it may do is said here once. It can use the internet, but not what is on this computer or in the same network without
 * encryption. Two things are still open, and nobody may promise otherwise:
 *
 * - No browser lets anybody forbid WebRTC, so that reaches everything. It does for a file too.
 * - On macOS its address ends in `localhost`, as `run-address.ts` says. A server on that computer which has a certificate and
 *   trusts every such page lets it read what a file couldn't.
 */
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import { extname } from 'node:path';
import type { Here } from '#backend/calls/here.ts';
import { inRun, type Run, runsOf } from '#backend/calls/play.ts';
import type { Wanted } from '#backend/calls/served.ts';
import { sendFile } from './files.ts';
import { refuse } from './guard.ts';
import { namesIn } from './names.ts';
import { idFrom, listenFor } from './run-address.ts';
import { mediaTypeFor } from './send.ts';

/** Where it may get something from, and send something to. */
const SOURCES = "'self' 'unsafe-inline' 'unsafe-eval' blob: data: https: wss:";
/** It opens no window, and leads nobody away from Glopper. */
const SANDBOX = 'allow-scripts allow-same-origin allow-pointer-lock';
/** All that it gets besides what every page can do. A camera, a place or what somebody copied is never there. */
const ALLOWED = 'autoplay; gamepad';

const written = (...rules: readonly string[]): OutgoingHttpHeaders => ({
  'cache-control': 'no-store',
  'content-security-policy': rules.join('; '),
  'referrer-policy': 'no-referrer',
});

/** For every file, since a worker goes by what came with its own. */
const ofRun = (page: string): OutgoingHttpHeaders =>
  written(
    `default-src ${SOURCES}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    `frame-ancestors 'self' ${page}`,
    `sandbox ${SANDBOX}`,
  );

/** How a file is packed that a browser unpacks by itself, as some engines build a game for the web. */
const PACKED = new Map([
  ['.br', 'br'],
  ['.gz', 'gzip'],
]);

/** What a browser has to know to run a file. One that is packed in another way, such as a level, stays as it is. */
function howToRead(name: string) {
  const packed = PACKED.get(extname(name).toLowerCase());
  const inner = packed === undefined ? name : name.slice(0, name.lastIndexOf('.'));
  const mediaType = mediaTypeFor(inner);
  const isUnpacked = packed !== undefined && (mediaType !== undefined || inner.endsWith('.data'));
  return { mediaType, encoding: isUnpacked ? { 'content-encoding': packed } : {} };
}

/** In a tab of its own it could lead somebody to another website, and a service worker would stay in the browser. */
const REFUSED = new Set(['document', 'serviceworker']);
/** A website can give a name of its own the address of this computer, so it has to be asked by the one that it has. */
const isFor = (host: string, { method = '', headers }: IncomingMessage): boolean =>
  headers.host === host && ['GET', 'HEAD'].includes(method) && !REFUSED.has(String(headers['sec-fetch-dest']));

/** Opens an address for a file. */
async function openRun(here: Here, page: string, runs: Wanted, id: string): Promise<Run> {
  const { server, host } = await listenFor(id);
  const rules = ofRun(page);
  const answer = async (request: IncomingMessage, response: ServerResponse) => {
    if (!isFor(host, request)) {
      refuse(response, 403, 'Forbidden.');
      return;
    }
    const name = namesIn(new URL(`/run${request.url ?? '/'}`, page)).join('/');
    const found = await inRun(here, runs, name);
    const { mediaType, encoding } = howToRead(name);
    const how = { headers: { ...rules, ...encoding }, mediaType };
    if (!found || !(await sendFile(here, found, how, request, response))) refuse(response, 404, 'File not found.');
  };
  server.on('request', (request, response) => {
    answer(request, response).catch((error: unknown) => {
      if (!response.headersSent) console.error(request.url, error);
      response.destroy();
    });
  });
  const end = () => {
    server.closeAllConnections();
    server.close();
  };
  return { at: `http://${host}/${encodeURIComponent(runs.place.slice(runs.place.lastIndexOf('/') + 1))}`, end };
}

/** From now on files can run, and only the page of Glopper at `page` can show them. */
export function letRun(here: Here, page: string, secret: string): void {
  runsOf(here).way = {
    idOf: ({ project, place }) => idFrom(secret, project, place),
    open: (found, id) => openRun(here, page, found, id),
  };
}

/**
 * At `/run/ID`: the frame around what runs. The page shows this one, because only what is written anew for each can name its
 * address and no other, and so nothing in there can go to another website.
 */
export async function sendRun(here: Here, url: URL, _: IncomingMessage, response: ServerResponse): Promise<boolean> {
  const at = await runsOf(here).at(namesIn(url)[0] ?? '');
  if (at === undefined) return false;
  response.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    ...written(
      "default-src 'none'",
      "style-src 'unsafe-inline'",
      `frame-src ${new URL(at).origin}`,
      "frame-ancestors 'self'",
    ),
  });
  response.end(
    `<!doctype html><title>Glopper</title><style>body{margin:0}iframe{display:block;border:0;width:100vw;height:100vh}</style><iframe src="${at}" sandbox="${SANDBOX}" allow="${ALLOWED}"></iframe>`,
  );
  return true;
}
