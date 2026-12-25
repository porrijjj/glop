/** What shows a file small that only another website has. */
import { doesMove, elsewhereOf, type FileType, typeOf } from '#backend/files/file-type.ts';
import type { Given } from '#calls/call.ts';
import type { cover } from '#calls/shapes/files.ts';
import { baseOf } from './origins.ts';

const withoutScheme = (link: string) => link.replace(/^https?:\/\//u, '').replace(/\/+$/u, '');

function nameBehind(link: string): string {
  const { pathname } = new URL(link);
  try {
    return baseOf(decodeURIComponent(pathname));
  } catch {
    return baseOf(pathname); // a percent sign that stands for itself
  }
}

export type Cover = Given<typeof cover>;

export function linked(types: readonly FileType[], link: string, name: string | undefined): Cover {
  const elsewhere = elsewhereOf(types, link);
  const type = typeOf(types, link);
  const { link: to = link, ...picture } = elsewhere ?? {};
  return {
    path: link,
    name: name ?? (type && !elsewhere ? nameBehind(link) : withoutScheme(link)),
    type: type?.id ?? null,
    ...(type && !elsewhere && { url: link.replace(/#.*$/u, '') }),
    ...(doesMove(types, link) && { moves: true }),
    needs: {},
    preview: null,
    link: to,
    site: new URL(to).hostname.replace(/^www\./u, ''),
    ...picture,
  };
}
