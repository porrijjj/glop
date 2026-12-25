/** The way in for the page. It listens only on this computer. */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Here } from '#backend/calls/here.ts';
import { answerCalls } from './calls.ts';
import { sendInstalled, sendListed } from './files.ts';
import { sendPreview, takePreview } from './previews.ts';
import { Guard } from './guard.ts';
import type { Page } from './page.ts';
import { fresh } from './proof.ts';
import { type Does, Told } from './told.ts';

const PREVIEWS = '/previews/';
/** What is no part of the page itself, by the first name in its address. */
const SENDS = new Map([
  ['files', sendListed],
  ['extensions', sendInstalled],
  ['previews', sendPreview],
]);

interface Options {
  readonly page: Page;
  /** What a command can ask for. */
  readonly does?: Does;
  /** Without it, any that is free. */
  readonly port?: number | undefined;
  /** Without it, a browser has to be let in again after each start. */
  readonly secret?: string | undefined;
}

const refuse = (response: ServerResponse, code: number, why: string) => {
  response.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(why);
};

/** Everything is only read here, except that the page brings the small pictures it drew. */
const isAllowed = ({ method, headers }: IncomingMessage, pathname: string): boolean =>
  method === 'GET' ||
  method === 'HEAD' ||
  (method === 'PUT' && pathname.startsWith(PREVIEWS) && headers.origin !== undefined);

/** Answers whoever may not ask, or has a key with them. Gives whether somebody else has to answer. */
function isWelcome(guard: Guard, { pathname, searchParams }: URL, request: IncomingMessage, response: ServerResponse) {
  if (!guard.isFor(request)) refuse(response, 403, 'This is not for you.');
  else if (!isAllowed(request, pathname)) refuse(response, 405, 'Nothing to do here.');
  else if (pathname !== '/open' || !guard.letIn(searchParams.get('key') ?? '', response)) {
    if (guard.isIn(request)) return true;
    refuse(response, 403, 'An address of glop works only once, so open it again.');
  }
  return false;
}

/** Answers until somebody calls `end`. `open` gives an address that lets one browser in. */
export async function serve(here: Here, { page, does = {}, port: wanted = 0, secret = fresh() }: Options) {
  const server = createServer();
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  server.once('error', reject).listen(wanted, '127.0.0.1', resolve);
  await promise;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it listens at a port, so this is never only a name
  const { port } = server.address() as AddressInfo;
  const guard = new Guard(port, secret);
  const told = new Told(does, secret);

  server.on('request', (request, response) => {
    const answer = async () => {
      const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
      const isCommand = request.method === 'POST' && guard.isNoPage(request);
      if (isCommand && (await told.answer(url.pathname.slice(1), running, request, response))) return;
      if (!isWelcome(guard, url, request, response)) return;
      const send = SENDS.get(url.pathname.split('/')[1] ?? '');
      if (request.method === 'PUT') {
        if (await takePreview(here, url, request)) response.writeHead(204).end();
        else refuse(response, 400, 'This is no small picture of a file here.');
      } else if (!send) await page.send(request, response);
      else if (!(await send(here, url, request, response))) refuse(response, 404, 'There is no such file.');
    };
    answer().catch((error: unknown) => {
      if (response.headersSent) response.destroy(); // mostly somebody who left before the end of a file
      else {
        console.error(request.url, error);
        refuse(response, 500, 'glop made a mistake. Where it runs, it says more.');
      }
    });
  });

  const { isWatched, hangUp } = answerCalls(server, here, guard, page);
  const running = {
    server,
    isWatched,
    port,
    open: (to = '/') => guard.open(to),
    end: () => {
      hangUp();
      server.closeAllConnections();
      server.close();
    },
  };
  return running;
}
