/** Answers the calls over a WebSocket, as the backend will, but with whatever it is given. */
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { initTRPC } from '@trpc/server';
import { applyWSSHandler } from '@trpc/server/adapters/ws';
import { WebSocketServer } from 'ws';
import type { z } from 'zod';
import { calls } from '#calls/list.ts';

type Calls = typeof calls;
export type Question<Name extends keyof Calls> = z.output<Calls[Name]['takes']>;
export type Output<Name extends keyof Calls> = z.input<Calls[Name]['gives']>;
type Answer<Name extends keyof Calls> = (question: Question<Name>) => Output<Name> | Promise<Output<Name>>;

/** What answers each call the page asks so far. */
export interface Answers {
  projects: Answer<'projects'>;
  open: Answer<'open'>;
  init: Answer<'init'>;
  project: Answer<'project'>;
  find: Answer<'find'>;
  choices: Answer<'choices'>;
  show: Answer<'show'>;
  file: Answer<'file'>;
  comment: Answer<'comment'>;
  reply: Answer<'reply'>;
  resolve: Answer<'resolve'>;
  reopen: Answer<'reopen'>;
  editComment: Answer<'editComment'>;
  deleteComment: Answer<'deleteComment'>;
  people: Answer<'people'>;
  faces: Answer<'faces'>;
  you: Answer<'you'>;
  watch: (question: Question<'watch'>, signal: AbortSignal | undefined) => AsyncIterable<Output<'watch'>>;
}

const { procedure, router } = initTRPC.create();

const routerOf = (answers: Answers) =>
  router({
    projects: procedure.input(calls.projects.takes).query(({ input }) => answers.projects(input)),
    open: procedure.input(calls.open.takes).mutation(({ input }) => answers.open(input)),
    init: procedure.input(calls.init.takes).mutation(({ input }) => answers.init(input)),
    project: procedure.input(calls.project.takes).query(({ input }) => answers.project(input)),
    find: procedure.input(calls.find.takes).query(({ input }) => answers.find(input)),
    choices: procedure.input(calls.choices.takes).query(({ input }) => answers.choices(input)),
    show: procedure.input(calls.show.takes).query(({ input }) => answers.show(input)),
    file: procedure.input(calls.file.takes).query(({ input }) => answers.file(input)),
    comment: procedure.input(calls.comment.takes).mutation(({ input }) => answers.comment(input)),
    reply: procedure.input(calls.reply.takes).mutation(({ input }) => answers.reply(input)),
    resolve: procedure.input(calls.resolve.takes).mutation(({ input }) => answers.resolve(input)),
    reopen: procedure.input(calls.reopen.takes).mutation(({ input }) => answers.reopen(input)),
    editComment: procedure.input(calls.editComment.takes).mutation(({ input }) => answers.editComment(input)),
    deleteComment: procedure.input(calls.deleteComment.takes).mutation(({ input }) => answers.deleteComment(input)),
    people: procedure.input(calls.people.takes).query(({ input }) => answers.people(input)),
    faces: procedure.input(calls.faces.takes).query(({ input }) => answers.faces(input)),
    you: procedure.input(calls.you.takes).mutation(({ input }) => answers.you(input)),
    watch: procedure.input(calls.watch.takes).subscription(({ input, signal }) => answers.watch(input, signal)),
  });

type Upgrade = (request: IncomingMessage, socket: Duplex, head: Buffer) => void;

/** Any server that lets go of a request for a WebSocket, such as that of Vite. */
interface Server {
  on: (event: 'upgrade', does: Upgrade) => unknown;
  off: (event: 'upgrade', does: Upgrade) => unknown;
}

/** Answers at `/calls` of this server, beside whatever else it does. Gives back how to stop. */
export function serve(server: Server, answers: Answers) {
  const sockets = new WebSocketServer({ noServer: true });
  const upgrade: Upgrade = (request, socket, head) => {
    if (request.url !== '/calls') return;
    sockets.handleUpgrade(request, socket, head, (opened) => sockets.emit('connection', opened, request));
  };
  server.on('upgrade', upgrade);
  applyWSSHandler({ wss: sockets, router: routerOf(answers) });
  return () => {
    server.off('upgrade', upgrade);
    for (const client of sockets.clients) client.terminate();
  };
}
