import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { find } from './find.ts';
import { isPublic } from './public.ts';
import { read } from '#calls/page-says.ts';

const PNG = Buffer.from('\u0089PNG\r\n\u001A\nlamp', 'latin1');
const asked: string[] = [];
const answers: Readonly<Record<string, RequestListener>> = {
  '/lamp': (_, response) => {
    response.setHeader('content-type', 'text/html; charset=windows-1252');
    const title = '<title>Lamp</title><meta property="og:title" content="Caf\u00E9 &amp; lamp">';
    const rest = '<meta property="og:image" content="/lamp.png"></head><title>Other</title>';
    response.end(Buffer.from(title + rest, 'latin1'));
  },
  '/plain': (_, response) => {
    response.setHeader('content-type', 'text/html').end('<title>\n Plain </title><meta name="og:image" content="/x">');
  },
  '/text': (_, response) => response.end('<title>No page</title>'),
  '/broken': (_, response) => response.writeHead(503).end(),
  '/moved': (_, response) => response.writeHead(302, { location: '/plain' }).end(),
  '/inside': (_, response) => response.writeHead(302, { location: 'http://router.example/' }).end(),
  '/around': (_, response) => response.writeHead(302, { location: '/around' }).end(),
  '/lamp.png': (_, response) => response.end(PNG),
  '/favicon.ico': (_, response) => response.end(PNG),
};
const server = createServer((request, response) => {
  asked.push(JSON.stringify([request.headers.host, request.headers]));
  const answer = answers[request.url ?? ''];
  if (answer) answer(request, response);
  else response.writeHead(200).end('<html>a page and no picture</html>');
});
let port = 0;
beforeAll(async () => {
  await new Promise<void>((done) => {
    server.listen(0, '127.0.0.1', done);
  });
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it listens at a port
  ({ port } = server.address() as AddressInfo);
});
afterAll(() => server.close());

/** Only lamps.example is out there, and nobody asks a real website. */
const finds = (host: string) => Promise.resolve(host === 'lamps.example' ? [{ address: '127.0.0.1', family: 4 }] : []);
const foundAt = (path: string, host = 'lamps.example') =>
  find(`http://ann:secret@${host}:${port}${path}`, new AbortController().signal, finds);

test('a page brings its title and its picture, or the icon of its website', async () => {
  expect(await foundAt('/lamp')).toEqual({ title: 'Caf\u00E9 & lamp', picture: PNG });
  expect(await foundAt('/moved')).toEqual({ title: 'Plain', icon: PNG });
  expect(await foundAt('/text')).toEqual({});
  await expect(foundAt('/broken')).rejects.toThrow('503');
  expect(asked.join()).not.toMatch(/cookie|referer|authorization|accept-language/iu);
});

test('nothing on this computer or around it is ever asked, also not after a redirect', async () => {
  asked.length = 0;
  expect(await foundAt('/lamp', 'router.example')).toEqual({});
  const real = new AbortController().signal;
  for (const host of ['127.0.0.1', 'localhost', '[::1]', '0x7f.1', '[::ffff:127.0.0.1]'])
    expect(await find(`http://${host}:${port}/lamp`, real)).toEqual({});
  expect(asked).toEqual([]);
  expect(await foundAt('/inside')).toEqual({});
  expect(await foundAt('/around')).toEqual({});
  expect(asked.join()).not.toContain('router');
});

test.each([
  ['1.1.1.1', true],
  ['2606:4700::1111', true],
  ['10.1.2.3', false],
  ['169.254.169.254', false],
  ['100.64.0.1', false],
  ['255.255.255.255', false],
  ['fe80::1', false],
  ['fd00::1', false],
  ['64:ff9b::a00:1', false],
  ['2002:7f00:1::', false],
])('whether %s is out on the internet: %s', (address, expected) => {
  expect(isPublic(address)).toBe(expected);
});

test('no page keeps Glopper busy, whatever is in it', () => {
  const at = new URL('https://lamps.example/');
  for (const piece of ['<title', '<meta "', '<script>', '<!--', '<meta content="&#', '<meta a', ' '])
    expect(read(piece + piece.repeat(200_000), at).pictures).toEqual([]);
});
