/** Asks the server like a browser does, for tests. */
import { type IncomingMessage, type OutgoingHttpHeaders, request } from 'node:http';
import { text } from 'node:stream/consumers';

interface Asks {
  readonly method?: string;
  readonly headers?: OutgoingHttpHeaders;
  readonly content?: Buffer | string | undefined;
}

/** Not `fetch`, since that lets nobody say that they are someone else. */
export async function askAt(port: number, path: string, { method = 'GET', headers = {}, content }: Asks = {}) {
  const { promise, resolve, reject } = Promise.withResolvers<IncomingMessage>();
  request(`http://127.0.0.1:${port}${path}`, { method, headers, agent: false }, resolve)
    .on('error', reject)
    .end(content);
  const response = await promise;
  return { code: response.statusCode, headers: response.headers, text: await text(response) };
}

/** The cookie that a browser keeps from an address of glopper. */
export async function cookieFrom(address: string): Promise<string> {
  const { port, pathname, search } = new URL(address);
  const { headers } = await askAt(Number(port), pathname + search);
  return String(headers['set-cookie']).replace(/;.*$/u, '');
}
