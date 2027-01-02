/** A link is saved with the address that always means the same. */
import { afterAll, expect, test } from 'vitest';
import { bakery, INSTALLED } from '#backend/calls/sample.ts';
import { linkType, type LinkType } from '#backend/files/link-type.ts';

const video: LinkType = {
  ...linkType.parse({
    id: 'video',
    name: 'Video',
    icon: 'play',
    addresses: ['https://video.example/', 'https://short.example/'],
    backend: 'video.mjs',
  }),
  id: 'cakes/video',
  extension: 'cakes',
  missing: [],
  code: () => ({
    lasting: ({ address }) => {
      const id = new URL(address).searchParams.get('v');
      return id === null ? undefined : `https://video.example/watch?v=${id}`;
    },
  }),
};
let linkTypes: LinkType[] = [];
const { asking, end } = bakery(() => ({ ...INSTALLED(), linkTypes }));
afterAll(end);

const [SHORT, LASTING] = ['https://short.example/?v=7&list=new', 'https://video.example/watch?v=7'];

test('a link is saved and found by the address that always means the same, and one that is there already stays', async () => {
  const pack = { name: 'Lantern lantern-0', stage: 'pack', by: 'ann' };
  const attached = async (...files: string[]) => {
    const { step, workflow, links, isNew } = await asking.attach({ ...pack, files });
    return { links, isNew, files: workflow?.steps.find(({ id }) => id === step)?.files.map(({ path }) => path) };
  };
  const [old, plain, channel] = [
    'https://short.example/?v=1',
    'https://site.example/?v=7',
    'https://video.example/new',
  ];
  await attached(old);
  linkTypes = [video];
  const links = [{ from: SHORT, to: LASTING }];
  expect(await attached(old, plain, channel, SHORT)).toEqual({
    isNew: true,
    links,
    files: [old, plain, channel, LASTING],
  });
  expect((await attached(SHORT)).isNew).toBe(false);
  expect((await asking.detach({ ...pack, files: [SHORT] })).removed).toEqual([LASTING]);
});
