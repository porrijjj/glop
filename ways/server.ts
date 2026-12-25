/** The way in for the page. It listens only on this computer. */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { applyWSSHandler } from '@trpc/server/adapters/ws';
import { WebSocketServer } from 'ws';
import type { Here } from '#backend/calls/here.ts';
import { sendFile } from './files.ts';
import { sendPreview, takePreview } from './previews.ts';
import { Guard, newKey } from './guard.ts';
import { routerOf } from './router.ts';

/** More than anybody writes in a comment. */
const MOST = 4_000_000;
const PREVIEWS = '/previews/';

/** Sends what the page itself is made of. */
type SendPage = (request: IncomingMessage, response: ServerResponse) => void;

interface Options {
  readonly page: SendPage;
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

/** Answers the calls of the page, all over one WebSocket. Gives how to stop. */
function answerCalls(server: Server, here: Here, guard: Guard) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: MOST });
  server.on('upgrade', (request, socket, head) => {
    if (request.url !== '/calls') return;
    // Nobody else hears of what goes wrong in here, and then all of glop would stop
    socket.on('error', () => socket.destroy());
    try {
      if (guard.isFor(request) && request.headers.origin !== undefined && guard.isIn(request))
        sockets.handleUpgrade(request, socket, head, (opened) => sockets.emit('connection', opened, request));
      else socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    } catch (error) {
      console.error(error);
      socket.destroy();
    }
  });
  applyWSSHandler({
    wss: sockets,
    router: routerOf(here),
    onError: ({ error, path }) => {
      if (error.code === 'INTERNAL_SERVER_ERROR') console.error(path, error.cause ?? error);
    },
  });
  return () => {
    for (const client of sockets.clients) client.terminate();
  };
}

/** Answers until somebody calls `end`. `open` gives an address that lets one browser in. */
export async function serve(here: Here, { page, port: wanted = 0, secret = newKey() }: Options) {
  const server = createServer();
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  server.once('error', reject).listen(wanted, '127.0.0.1', resolve);
  await promise;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it listens at a port, so this is never only a name
  const { port } = server.address() as AddressInfo;
  const guard = new Guard(port, secret);

  server.on('request', (request, response) => {
    const answer = async () => {
      const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
      if (!isWelcome(guard, url, request, response)) return;
      const isPreview = url.pathname.startsWith(PREVIEWS);
      if (request.method === 'PUT') {
        if (await takePreview(here, url, request)) response.writeHead(204).end();
        else refuse(response, 400, 'This is no small picture of a file here.');
      } else if (!isPreview && !url.pathname.startsWith('/files/')) page(request, response);
      else if (!(await (isPreview ? sendPreview : sendFile)(here, url, request, response)))
        refuse(response, 404, 'There is no such file.');
    };
    answer().catch((error: unknown) => {
      if (response.headersSent) response.destroy(); // mostly somebody who left before the end of a file
      else {
        console.error(request.url, error);
        refuse(response, 500, 'glop made a mistake. Where it runs, it says more.');
      }
    });
  });

  const hangUp = answerCalls(server, here, guard);
  return {
    server,
    port,
    open: (to = '/') => guard.open(to),
    end: () => {
      hangUp();
      server.closeAllConnections();
      server.close();
    },
  };
}
