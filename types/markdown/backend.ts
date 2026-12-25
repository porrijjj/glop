/** Texts with formatting, which can show other files between their words. */
import { lexer, walkTokens, type Token } from 'marked';
import type { Content, FileType } from '#backend/files/file-type.ts';
import { LARGEST } from '#types/text/page/largest.ts';

/** Another website, a place in the text itself, and whatever else is no file in a project. */
const ELSEWHERE = /^(?:[a-z][a-z\d+.-]*:|[/\\#])/iu;

/** Each line is one `[words](path)`, or only a path. */
const inBlock = (text: string) =>
  text.split('\n').map((line) => /\[[^\]]*\]\(([^)]+)\)/u.exec(line)?.[1] ?? line.trim());

/** What `marked` leaves as it is written, whoever draws the text reads as the sign that it stands for. */
const pathsOf = (all: readonly string[]) =>
  [...new Set(all)].filter((path) => path !== '' && !ELSEWHERE.test(path)).map((path) => path.replaceAll('&amp;', '&'));

/** The paths of the files it shows, and of those its links lead to. */
function namedIn(text: string) {
  const shows: string[] = [];
  const leads: string[] = [];
  const read = (token: Token) => {
    if (token.type === 'image') shows.push(String(token['href']));
    if (token.type === 'link') leads.push(String(token['href']));
    if (token.type === 'code' && token['lang'] === 'files') shows.push(...inBlock(String(token['text'])));
  };
  void walkTokens(lexer(text), read);
  return { shows: pathsOf(shows), leads: pathsOf(leads) };
}

export default {
  name: 'Markdown',
  icon: 'text',
  endings: { '.md': {} },
  cover: false,
  version: 1,
  measure: ({ size, read }: Content) => (size > LARGEST ? undefined : namedIn(read(0, size).toString())),
} satisfies Omit<FileType, 'id'>;
