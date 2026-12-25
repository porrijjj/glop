/** Videos that can only be seen on their own website, which has a picture of each. */
import type { Elsewhere, TypeCode } from '#backend/files/type-code.ts';

const ID = /^[\w-]{11}$/u;
/** They are as long as an ID, and are lists of videos. */
const LISTS = new Set(['videoseries', 'live_stream']);

/** The ID of the one video an address opens. */
function idIn({ hostname, pathname, searchParams }: URL): string | undefined {
  const [folder = '', id = '', ...more] = pathname.replaceAll(/^\/+|\/+$/gu, '').split('/');
  if (more.length > 0) return undefined;
  if (hostname === 'youtu.be') return id === '' ? folder : undefined;
  if (folder === 'watch' && id === '') return searchParams.get('v') ?? undefined;
  if (folder === 'embed' && LISTS.has(id)) return undefined;
  return ['shorts', 'live', 'embed'].includes(folder) ? id : undefined;
}

function elsewhere(address: URL): Elsewhere | undefined {
  const id = idIn(address);
  if (id === undefined || !ID.test(id)) return undefined;
  const from = address.searchParams.getAll('start').filter((one) => /^\d+$/u.test(one));
  const watch = `https://www.youtube.com/watch?v=${id}${from.map((one) => `&t=${one}`).join('')}`;
  return {
    preview: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    blank: 120,
    // That address only works inside another page
    ...(address.pathname.includes('/embed/') && { link: watch }),
  };
}

export default { elsewhere } satisfies TypeCode;
