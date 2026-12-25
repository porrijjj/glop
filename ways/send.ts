/** Sends a file, or the piece of it that somebody asks for, such as a player that jumps to the middle. */
import type { FileHandle } from 'node:fs/promises';
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';
import { extname } from 'node:path';
import { pipeline } from 'node:stream/promises';

/** Those a browser has to know. It gets any other as bytes. */
const TYPES: Readonly<Record<string, string>> = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.flac': 'audio/flac',
  '.gif': 'image/gif',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.html': 'text/html; charset=utf-8',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.m4a': 'audio/mp4',
  '.md': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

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

/** `name` says what kind of file it is. */
export async function send(
  file: FileHandle,
  name: string,
  { method, headers }: IncomingMessage,
  response: ServerResponse,
  more: OutgoingHttpHeaders,
): Promise<void> {
  const { size } = await file.stat();
  const piece = pieceOf(headers.range, size);
  const own = {
    ...more,
    'accept-ranges': 'bytes',
    'content-type': TYPES[extname(name).toLowerCase()] ?? 'application/octet-stream',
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
  else await pipeline(file.createReadStream({ start, end, autoClose: false }), response);
}
