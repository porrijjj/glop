import type { Server } from 'node:http';
import { applyWSSHandler } from '@trpc/server/adapters/ws';
import { WebSocketServer } from 'ws';
import type { Here } from '#backend/calls/here.ts';
import type { Guard } from './guard.ts';
import type { Page } from './page.ts';
import { routerOf } from './router.ts';

/** More than anybody writes in a comment. */
const MOST = 4_000_000;

/** Answers the calls of the page, all over one WebSocket. Gives how to stop. */
export function answerCalls(server: Server, here: Here, guard: Guard, { hasSockets }: Page) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: MOST });
  server.on('upgrade', (request, socket, head) => {
    if (hasSockets === true && request.url !== '/calls') return;
    // Nobody else hears of what goes wrong in here, and then all of Glopper would stop
    socket.on('error', () => socket.destroy());
    try {
      if (
        request.url === '/calls' &&
        guard.isFor(request) &&
        request.headers.origin !== undefined &&
        guard.isIn(request)
      )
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
  return {
    /** Whether a page is open. */
    isWatched: () => sockets.clients.size > 0,
    hangUp: () => {
      for (const client of sockets.clients) client.terminate();
    },
  };
}
