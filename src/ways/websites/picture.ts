/** What a picture from a website is, by its first bytes, since a website can say anything. Nothing else is ever kept. */

const STARTS = [
  ['image/png', '\u0089PNG\r\n\u001A\n'],
  ['image/jpeg', '\u00FF\u00D8\u00FF'],
  ['image/gif', 'GIF8'],
  ['image/x-icon', '\0\0\u0001\0'],
] as const;

/** How many bytes it takes to tell. */
export const HEAD = 1024;

/** None for anything that a browser doesn't show as a picture. */
export function pictureType(content: Buffer): string | undefined {
  const head = content.toString('latin1', 0, HEAD);
  const known = STARTS.find(([, start]) => head.startsWith(start));
  if (known) return known[0];
  if (head.startsWith('RIFF') && head.startsWith('WEBP', 8)) return 'image/webp';
  if (/^[^]{4}ftypavi[fs]/u.test(head)) return 'image/avif';
  return /^(?:\u00EF\u00BB\u00BF)?\s*<(?:svg|\?xml|!--|!doctype svg)/iu.test(head) && /<svg[\s>]/iu.test(head)
    ? 'image/svg+xml'
    : undefined;
}
