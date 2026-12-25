/** What websites say about the pages that records link to. Whoever keeps a project open looks, and only once for each link. */
import { createHash } from 'node:crypto';
import { type Database, unpacked } from './database.ts';
import { newVersion } from './notes.ts';
import { Pictures } from './pictures.ts';

/** What a website has for a page, for whoever shows a link to it. Some have nothing. */
export interface Website {
  readonly title?: string;
  /** The picture of the page. */
  readonly picture?: Uint8Array;
  /** The icon of the website, for a page without a picture. */
  readonly icon?: Uint8Array;
}
/** The same with the fingerprints of its pictures. */
type Known = { readonly [Key in keyof Website]: string };

/** None while nobody has looked. */
export function websiteAt(db: Database, link: string): Known | undefined {
  const [row] = db.all<[string]>('select said from websites where link = ?', link);
  return row && unpacked<Known>(row[0]);
}

export function keepWebsites(db: Database, root: string, all: ReadonlyMap<string, Website>): void {
  const pictures = new Pictures(root, 'websites');
  const kept = (content: Uint8Array) => {
    const mark = createHash('sha256').update(content).digest('hex');
    if (!pictures.has(mark)) pictures.keep(mark, content);
    return mark;
  };
  const rows = Array.from(all, ([link, { title, picture, icon }]): [string, Known] => [
    link,
    {
      ...(title !== undefined && { title }),
      ...(picture && { picture: kept(picture) }),
      ...(icon && { icon: kept(icon) }),
    },
  ]);
  db.change(() => {
    for (const [link, known] of rows)
      db.run('insert or replace into websites values (?, ?)', link, JSON.stringify(known));
    newVersion(db, new Set()); // no list depends on it
  });
}

/** Forgets those that no record links to any more. */
export function forgetWebsites(db: Database, root: string): void {
  db.change(() => db.run('delete from websites where link not in (select place from listed)'));
  const used = new Set(
    db.all<[string]>('select said from websites').flatMap(([said]) => {
      const { picture, icon } = unpacked<Known>(said);
      return [picture, icon];
    }),
  );
  new Pictures(root, 'websites').only((mark) => used.has(mark));
}
