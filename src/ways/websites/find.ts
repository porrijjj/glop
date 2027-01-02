/** Finds what a website has for a link: the title and the picture of that page, or else the icon of the website. */
import type { Website } from '#backend/calls/websites.ts';
import { type Finds, load, type Loaded } from './load.ts';
import { pictureType } from './picture.ts';
import { read } from '#calls/page-says.ts';

/** For a page with all that belongs to it. */
const PATIENCE = 20_000;
/** The part of a page that says what it is comes first. */
const PAGE = { accept: 'text/html,application/xhtml+xml', most: 2_000_000, end: '</head' };
const PICTURE = { accept: 'image/avif,image/webp,image/*', most: 5_000_000 };

/** Most say in which alphabet they are written, either beside the page or at its start. */
function textOf({ type, content }: Loaded): string {
  const said = /charset\s*=\s*["']?([\w-]+)/iu;
  const [, alphabet = 'utf-8'] = said.exec(type) ?? said.exec(content.toString('latin1', 0, 1024)) ?? [];
  try {
    return new TextDecoder(alphabet).decode(content);
  } catch {
    return content.toString(); // there is no such alphabet
  }
}

/** Fails when the page can't be reached right now. What only lacks its picture is there without one. */
export async function find(link: string, closed: AbortSignal, finds?: Finds): Promise<Website> {
  const signal = AbortSignal.any([closed, AbortSignal.timeout(PATIENCE)]);
  const page = await load(new URL(link), { ...PAGE, signal, finds });
  if (!page || !/^(?:text\/html|application\/xhtml\+xml)/iu.test(page.type)) return {};
  const { title, pictures, icons } = read(textOf(page), page.at);
  /** The first that is there. A website that has none of the first two has none. */
  const first = async (all: readonly URL[]): Promise<Buffer | null> => {
    for (const one of all.slice(0, 2)) {
      const found = await load(one, { ...PICTURE, signal, finds }).catch(() => null);
      if (found && pictureType(found.content) !== undefined) return found.content;
    }
    return null;
  };
  const picture = await first(pictures);
  const icon = picture ? null : await first(icons);
  closed.throwIfAborted();
  return { ...(title !== undefined && { title }), ...(picture && { picture }), ...(icon && { icon }) };
}
