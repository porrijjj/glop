import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { VERSION } from '#backend/calls/at-home.ts';
import { bodyOf } from './body.ts';
import { type Answered, asked, type Asked } from './tell.ts';

/** The server that a command talks to. */
interface Running {
  readonly server: Server;
  readonly open: (to?: string) => string;
}
type Do = (asks: Asked, glop: Running) => Omit<Answered, 'version'>;
/** What a command can ask for, by the end of the address. */
export type Does = Readonly<Record<string, Do>>;

const MOST = 100_000;

/** Does what a command asks for. */
export async function answerCommand(
  does: Do | undefined,
  glop: Running,
  request: IncomingMessage,
  response: ServerResponse,
) {
  const asks = asked.parse(JSON.parse(String(await bodyOf(request, MOST))));
  const answer: Answered = { version: VERSION, ...does?.(asks, glop) };
  response
    .writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    .end(JSON.stringify(answer));
}
