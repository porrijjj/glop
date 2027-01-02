/** What shows a file small that only another website has. */
import type { Now } from '#backend/cache/now.ts';
import { websiteAt } from '#backend/cache/websites.ts';
import { doesMove, typeOf } from '#backend/files/file-type.ts';
import type { Given } from '#calls/call.ts';
import type { cover } from '#calls/shapes/files.ts';
import { inAddress } from './address.ts';

const lastOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const withoutScheme = (link: string) => link.replace(/^https?:\/\//iu, '').replace(/\/+$/u, '');

function nameBehind(link: string): string {
  const { pathname } = new URL(link);
  try {
    return lastOf(decodeURIComponent(pathname));
  } catch {
    return lastOf(pathname); // a percent sign that stands for itself
  }
}

export type Cover = Given<typeof cover>;

/** One that ends like a picture can still be a page about it, which its website says by having a title for it. */
export function linked({ db, id, types }: Now, link: string, name: string | undefined): Cover {
  const type = typeOf(types, link);
  const known = websiteAt(db, link);
  const { title, picture, icon } = known ?? {};
  const isPage = !type || title !== undefined;
  const at = (mark: string) => `/websites/${inAddress(id, mark)}`;
  return {
    path: link,
    name: name ?? title ?? (isPage ? withoutScheme(link) : nameBehind(link)),
    type: type?.id ?? null,
    ...(!isPage && { url: link.replace(/#.*$/u, '') }),
    ...(!isPage && doesMove(types, link) && { moves: true }),
    needs: {},
    preview: picture === undefined ? null : at(picture),
    ...(icon !== undefined && { icon: at(icon) }),
    link,
    site: new URL(link).host.replace(/^www\./u, ''),
    ...(!known && { unseen: true }),
  };
}
