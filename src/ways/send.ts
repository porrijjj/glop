/** Sends a file, or the piece of it that somebody asks for, such as a player that jumps to the middle. */
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import { extname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { OpenFile } from '#backend/calls/open-files.ts';

/**
 * Those of the page itself, and of what a browser opens although no type of file has it. A type says its own, and a browser
 * gets any other as bytes.
 */
const TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.opus': 'audio/ogg',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
};
export const mediaTypeFor = (name: string): string | undefined => TYPES[extname(name).toLowerCase()];

const YEAR = 31_536_000;
/** For what never becomes another, so a browser doesn't ask for it again. */
export const FOREVER: OutgoingHttpHeaders = { 'cache-control': `private, max-age=${YEAR}, immutable` };

interface Piece {
  readonly start: number;
  /** The last byte of it. */
  readonly end: number;
}

/** The piece somebody wants. None for all of it, also when they ask in a way nobody has to understand. */
function pieceOf(range: string | undefined, size: number): Piece | 'outside' | undefined {
  const [, from = '', to = ''] = /^bytes=(\d*)-(\d*)$/u.exec(range ?? '') ?? [];
  if (from === '' && to === '') return undefined;
  const start = from === '' ? Math.max(0, size - Number(to)) : Number(from);
  const end = from === '' || to === '' ? size - 1 : Math.min(Number(to), size - 1);
  return start > end ? 'outside' : { start, end };
}

/** `mediaType` is what a browser has to know of it. */
export async function send(
  { mark: { size }, part }: OpenFile,
  mediaType: string | undefined,
  { method, headers }: IncomingMessage,
  response: ServerResponse,
  more: OutgoingHttpHeaders,
): Promise<void> {
  const piece = pieceOf(headers.range, size);
  const own = {
    ...more,
    'accept-ranges': 'bytes',
    'content-type': mediaType ?? 'application/octet-stream',
    'cross-origin-resource-policy': 'same-origin',
    'x-content-type-options': 'nosniff',
  };
  if (piece === 'outside') {
    response.writeHead(416, { ...own, 'content-range': `bytes */${size}` }).end();
    return;
  }
  const { start, end } = piece ?? { start: 0, end: size - 1 };
  response.writeHead(piece ? 206 : 200, {
    ...own,
    'content-length': end - start + 1,
    ...(piece && { 'content-range': `bytes ${start}-${end}/${size}` }),
  });
  if (method === 'HEAD' || size === 0) response.end();
  else await pipeline(part(start, end), response);
}
