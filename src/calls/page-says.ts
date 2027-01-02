/** Reads what a page says about itself, in the tags that websites have for whoever shows a link to them. */

interface Said {
  title?: string;
  /** The addresses of its pictures and icons, the best first. */
  pictures: readonly URL[];
  icons: readonly URL[];
}

/** What a tag or a text between tags is. Each of these ends at the latest where the page does, so none is read twice. */
const PIECES =
  /<!--[^]*?(?:-->|$)|<(script|style|noscript|template|svg)\b[^]*?(?:<\/\1|$)|<title\b[^>]*(?:>|$)([^<]*)|<(meta|link|base)\b((?:[^>"']|"[^"]*(?:"|$)|'[^']*(?:'|$)){0,2000})/giu;
const ATTRIBUTES = /([^\s"'=<>/]{1,50})\s*=\s*(?:"([^"]*)(?:"|$)|'([^']*)(?:'|$)|([^\s"'>]+))/gu;

const NAMED: Readonly<Record<string, string>> = {
  amp: '&',
  apos: "'",
  gt: '>',
  hellip: '…',
  laquo: '«',
  ldquo: '“',
  lsquo: '‘',
  lt: '<',
  mdash: '—',
  middot: '·',
  nbsp: ' ',
  ndash: '–',
  quot: '"',
  raquo: '»',
  rdquo: '”',
  rsquo: '’',
};
const character = (code: number) => (code > 0 && code <= 0x10_ff_ff ? String.fromCodePoint(code) : '');
const decoded = (text: string) =>
  text.replaceAll(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/giu, (whole, hex?: string, number?: string, name = '') =>
    hex === undefined && number === undefined
      ? (NAMED[String(name)] ?? whole)
      : character(hex === undefined ? Number(number) : Number.parseInt(hex, 16)),
  );

/** Longer than any title that helps. */
const LONGEST = 200;
function titleIn(text: string | undefined): string | undefined {
  // Also nothing that turns the direction of the words around it
  const all = decoded(text ?? '')
    .replaceAll(/[\s\p{Cc}\u200E\u200F\u202A-\u202E\u2066-\u2069]+/gu, ' ')
    .trim();
  if (all === '') return undefined;
  const short = all.slice(0, LONGEST).replace(/\S*$/u, ''); // never half a word, or half a letter
  return all.length > LONGEST ? `${short.trimEnd()}…` : all;
}

const attributesIn = (tag: string) =>
  new Map(
    Array.from(tag.matchAll(ATTRIBUTES), ([, name = '', double, single, bare]) => [
      name.toLowerCase(),
      decoded(double ?? single ?? bare ?? ''),
    ]),
  );

/** How wide an icon is, as far as its tag says. One that is drawn at any size is the best. */
function widthOf(link: ReadonlyMap<string, string>): number {
  const sizes = link.get('sizes') ?? '';
  return sizes === 'any' || link.get('type') === 'image/svg+xml' ? Infinity : Number(/^\d+/u.exec(sizes)?.[0] ?? 0);
}

const PICTURES = ['og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src'];
const TITLES = ['og:title', 'twitter:title'];

/** `at` is where the page is. */
export function read(page: string, at: URL): Said {
  /** The first of each, by its name. */
  const metas = new Map<string, string>();
  const links: ReadonlyMap<string, string>[] = [];
  let [title, base]: (string | undefined)[] = [];
  for (const [, , text, tag = '', inside = ''] of page.matchAll(PIECES)) {
    title ??= text;
    if (tag === '') continue;
    const all = attributesIn(inside);
    const name = (all.get('property') ?? all.get('name') ?? '').toLowerCase();
    if (tag.toLowerCase() === 'base') base ??= all.get('href');
    else if (tag.toLowerCase() === 'link') links.push(all);
    else if ((all.get('content') ?? '').trim() !== '' && !metas.has(name)) metas.set(name, all.get('content') ?? '');
  }
  const from = URL.parse(base ?? '', at.href) ?? at;
  const addresses = (all: readonly (string | undefined)[]) =>
    all.flatMap((one) => (one === undefined || one.trim() === '' ? [] : (URL.parse(one.trim(), from.href) ?? [])));
  const icons = links
    .filter((link) => /(?:^|\s)(?:icon|apple-touch-icon)(?:\s|$)/iu.test(link.get('rel') ?? ''))
    .toSorted((a, b) => (widthOf(a) < widthOf(b) ? 1 : widthOf(a) > widthOf(b) ? -1 : 0));
  const own = titleIn(TITLES.map((one) => metas.get(one)).find((one) => one !== undefined) ?? title);
  return {
    ...(own !== undefined && { title: own }),
    pictures: addresses(PICTURES.map((one) => metas.get(one))),
    icons: addresses([...icons.map((link) => link.get('href')), '/favicon.ico']),
  };
}

/** What is between the tags of a script or a style counts as none of them. */
const LOADING =
  /<!--[^]*?(?:-->|$)|<(script)\b((?:[^>"']|"[^"]*(?:"|$)|'[^']*(?:'|$)){0,2000})[^]*?(?:<\/script|$)|<(?:style|template)\b[^]*?(?:<\/(?:style|template)|$)|<(link|img|source|audio|video|embed|iframe)\b((?:[^>"']|"[^"]*(?:"|$)|'[^']*(?:'|$)){0,2000})/giu;
/** Whatever else a link leads to, such as the page before, isn't loaded with this one. */
const LOADED = /(?:^|\s)(?:stylesheet|icon|preload|modulepreload)(?:\s|$)/iu;

/** The addresses of what its tags load or show. Its scripts can load more. */
export function loadedBy(page: string, at: URL): URL[] {
  const all = Array.from(page.matchAll(LOADING), ([, script, inScript = '', tag = script ?? '', inside = inScript]) => {
    const said = attributesIn(inside);
    if (tag.toLowerCase() !== 'link') return said.get('src');
    return LOADED.test(said.get('rel') ?? '') ? said.get('href') : undefined;
  });
  return all.flatMap((one) => (one === undefined || one.trim() === '' ? [] : (URL.parse(one.trim(), at.href) ?? [])));
}
