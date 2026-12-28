/** The way in for the page. It listens only on this computer. */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Here } from '#backend/calls/here.ts';
import { answerCalls } from './calls.ts';
import { SENDS } from './sends.ts';
import { Guard } from './guard.ts';
import type { Page } from './page.ts';
import { fresh } from './proof.ts';
import { Takes } from './takes.ts';
import { type Does, Told } from './told.ts';

interface Options {
  readonly page: Page;
  /** What a command can ask for. */
  readonly does?: Does;
  /** Without it, any that is free. */
  readonly port?: number | undefined;
  /** Without it, a browser has to be let in again after each start. */
  readonly secret?: string | undefined;
  /** Another way to find what a website says about a page. */
  readonly find?: ConstructorParameters<typeof Takes>[1];
}

const refuse = (response: ServerResponse, code: number, why: string) => {
  response.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }).end(why);
};

function tellTaken(response: ServerResponse, taken: object | boolean): void {
  if (taken === false) refuse(response, 400, 'No matching record for this request.');
  else if (taken === true) response.writeHead(204).end();
  else response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(taken));
}

/** Answers whoever may not ask, or has a key with them. Gives whether somebody else has to answer. */
function isWelcome(
  { guard, takes }: { readonly guard: Guard; readonly takes: Takes },
  { pathname, searchParams }: URL,
  request: IncomingMessage,
  response: ServerResponse,
) {
  const isRead = request.method === 'GET' || request.method === 'HEAD';
  if (!guard.isFor(request)) refuse(response, 403, 'Forbidden.');
  else if (!isRead && !takes.isAllowed(request, pathname)) refuse(response, 405, 'Method not allowed.');
  else if (pathname !== '/open' || !guard.letIn(searchParams.get('key') ?? '', response)) {
    if (guard.isIn(request)) return true;
    refuse(response, 403, 'This link can only be used once. Run glopper open again.');
  }
  return false;
}

/** Answers until somebody calls `end`. `open` gives an address that lets one browser in. */
export async function serve(here: Here, { page, does = {}, port: wanted = 0, secret = fresh(), find }: Options) {
  const server = createServer();
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  server.once('error', reject).listen(wanted, '127.0.0.1', resolve);
  await promise;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it listens at a port, so this is never only a name
  const { port } = server.address() as AddressInfo;
  const guard = new Guard(port, secret);
  const told = new Told(does, secret);
  const takes = new Takes(here, find);

  server.on('request', (request, response) => {
    const answer = async () => {
      const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
      const isCommand = request.method === 'POST' && guard.isNoPage(request);
      if (isCommand && (await told.answer(url.pathname.slice(1), running, request, response))) return;
      if (!isWelcome({ guard, takes }, url, request, response)) return;
      const [, first = '', extension = ''] = url.pathname.split('/');
      const isWithPage = first === 'drawn' && page.draws?.(extension) === true;
      const send = isWithPage ? undefined : SENDS.get(first);
      if (request.method === 'PUT') tellTaken(response, await takes.take(url, request));
      else if (!send) await page.send(request, response);
      else if (!(await send(here, url, request, response))) refuse(response, 404, 'File not found.');
    };
    answer().catch((error: unknown) => {
      if (response.headersSent) response.destroy(); // mostly somebody who left before the end of a file
      else {
        console.error(request.url, error);
        refuse(response, 500, 'Glopper encountered an unexpected error. See the server output for details.');
      }
    });
  });
  const { isWatched, hangUp } = answerCalls(server, here, guard, page);
  const running = {
    server,
    isWatched,
    isUsed: () => isWatched() || guard.isAwaiting,
    port,
    open: (to = '/') => guard.open(to),
    end: () => {
      hangUp();
      takes.close();
      server.closeAllConnections();
      server.close();
    },
  };
  return running;
}
