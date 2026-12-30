import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, onTestFinished, test, vi } from 'vitest';
import { cover, type Cover } from '#calls/shapes/files.ts';
import type { load as bring } from '#page/data/load.ts';
import { Previews } from './previews.ts';

const { fetch: fetching } = globalThis;
const asked: string[] = [];
const server = createServer((request, response) => {
  asked.push(`${request.method} ${request.url}`);
  response.writeHead(request.method === 'PUT' ? 204 : 200).end();
});
let at = '';
beforeAll(async () => {
  await new Promise<void>((done) => {
    server.listen(0, '127.0.0.1', done);
  });
  at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.close();
});

test('a small picture is drawn and kept once, few at a time, and not for somebody who has left', async () => {
  const previews = new Previews();
  let now = 0;
  let most = 0;
  const wanted = (name: string, picture?: Blob) => ({
    place: `${at}/${name}.webp`,
    file: cover.parse({ path: name, name, type: 'image', url: `${at}/${name}`, preview: null }),
    draw: async (file: Cover, { load, signal: own }: { load: typeof bring; signal: AbortSignal }) => {
      await load(String(file.url), { signal: own });
      most = Math.max(most, (now += 1));
      await new Promise((done) => {
        setTimeout(done, 20);
      });
      now -= 1;
      return picture;
    },
  });
  const { signal } = new AbortController();
  const left = new AbortController();
  const drawn = new Blob(['drawn']);
  const all = ['lamp', 'lamp', 'gull', 'lamp'].map((name) => previews.draw(wanted(name, drawn), signal));
  all.push(previews.draw(wanted('small'), signal));
  const gone = previews.draw(wanted('barrel'), left.signal);
  left.abort();
  await expect(gone).rejects.toThrow('Nobody');
  await Promise.all(all);
  expect(most).toBeLessThanOrEqual(2);
  expect(asked.toSorted()).toEqual(['GET /gull', 'GET /lamp', 'GET /small', 'PUT /gull.webp', 'PUT /lamp.webp']);
  expect(previews.at(`${at}/lamp.webp`)).toEqual({ at: `${at}/lamp.webp` });
  expect(previews.at(`${at}/small.webp`)).toEqual({ at: `${at}/small` });
});

test('one that was cut off is drawn once Glopper is back, and only one that comes and still fails is damaged', async () => {
  const previews = new Previews();
  const { signal } = new AbortController();
  const away = new TypeError('Failed to fetch');
  const reaching = vi.fn<(to: string, how?: RequestInit) => Promise<Response>>((to, how) =>
    fetching(new URL(to, at), how),
  );
  // The file, and then Glopper itself
  onTestFinished(() => void vi.unstubAllGlobals());
  vi.stubGlobal('fetch', reaching.mockRejectedValueOnce(away).mockRejectedValueOnce(away));
  const wanted = (name: string, draw: () => Promise<Blob>) => ({
    place: `${at}/${name}.webp`,
    file: cover.parse({ path: name, name, type: 'image', url: `${at}/${name}`, preview: null }),
    draw: async (file: Cover, how: Pick<Parameters<typeof bring>[1], 'signal'> & { load: typeof bring }) => {
      await how.load(String(file.url), how);
      return draw();
    },
  });
  await previews.draw(
    wanted('cut', () => Promise.resolve(new Blob(['drawn']))),
    signal,
  );
  expect(previews.at(`${at}/cut.webp`)).toEqual({ at: `${at}/cut.webp` });
  await previews.draw(
    wanted('broken', () => Promise.reject(new Error('No picture'))),
    signal,
  );
  expect(previews.at(`${at}/broken.webp`)).toBe('damaged');
});
