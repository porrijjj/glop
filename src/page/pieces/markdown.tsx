/** Text with formatting, as people and agents write it. All of it is drawn as text, so nothing in it can run. */
import type { MarkedToken, Token, Tokens } from 'marked';
import { createElement, Fragment, useMemo, type MouseEvent, type ReactNode } from 'react';
import { tokensIn } from '#calls/shapes/written.ts';
import { APART, LOOKS } from './editor/looks.ts';
import { asWritten } from './entities.ts';
import { Guarded } from './guarded.ts';
import { headingAt, headingsIn, useWanted } from './headings.ts';
import { type Linked, LinkedCard, LinkedName } from './linked-record.tsx';
import { WebLink } from './web-link.tsx';

interface Props {
  /** Markdown. */
  text: string;
  /**
   * Draws a file at its place in the text, from its path and the words that go with it. Here and below a path is as
   * somebody wrote it, which can start at the folder of the text, so only Glopper knows which file it is.
   */
  file?: (path: string, words: string) => ReactNode;
  /** Draws a block marked `files`. */
  files?: (files: readonly { path: string; words: string }[]) => ReactNode;
  /** The address a link inside the project goes to. Without one only its words show. */
  linkTo?: (path: string) => string | undefined;
  /** The record that a link leads to. Alone on its line, it is a card there. */
  record?: (to: string) => Linked | undefined;
  /** Its lines are as long as its place, as in a log. */
  wide?: boolean;
}

interface How extends Omit<Props, 'text' | 'wide'> {
  /** It stands in a quote, which is quieter. */
  quoted?: boolean;
  /** It stands in a list with numbers. */
  numbered?: boolean;
  /** It stands among words, where there is no place for a picture. */
  inWords?: boolean;
  /** How many things it is in. */
  depth?: number;
  /** All of the text, which a link in it can lead to. */
  headings?: ReturnType<typeof headingsIn>;
}

/** A browser can't draw things that are in each other hundreds of times, so what is deeper than this shows as it is written. */
const DEEPEST = 20;

/** When it can't be read or drawn, it shows as it is written. */
export function Markdown({ text, wide = false, ...how }: Props) {
  return (
    <div className={`wrap-anywhere ${wide ? '' : 'max-w-words'}`}>
      <Guarded of={text} instead={<Plain text={text} />}>
        <Formatted text={text} {...how} />
      </Guarded>
    </div>
  );
}

const Plain = ({ text }: { text: string }) => <p className="whitespace-pre-wrap">{text}</p>;

function Formatted({ text, ...how }: Omit<Props, 'wide'>) {
  const known = useMemo(() => read(text), [text]);
  useWanted(known?.headings);
  return known ? draw(known.tokens, { ...how, headings: known.headings }) : <Plain text={text} />;
}

function read(text: string) {
  try {
    const tokens = tokensIn(text);
    // Where a link leads isn't shown, but when that is all somebody wrote, they meant the words
    if (tokens.every(({ type }) => type === 'def' || type === 'space')) return null;
    return { tokens, headings: headingsIn(tokens) };
  } catch {
    return null;
  }
}

type Kinds = { [One in MarkedToken as One['type']]: One };
type Kind = keyof Kinds;
type Draws = { [One in Kind]: (token: Kinds[One], how: How) => ReactNode };

/** What a text says never changes under it, so its pieces need no names. */
const all = (pieces: readonly ReactNode[]) => createElement(Fragment, null, ...pieces);

const isKnown = (token: Token): token is MarkedToken => token.type in draws;
const drawOne = <One extends Kind>(kind: One, token: Kinds[One], how: How) => draws[kind](token, how);
function draw(tokens: readonly Token[] = [], { depth = 0, ...how }: How = {}): ReactNode {
  const inside = { ...how, depth: depth + 1 };
  const canDraw = (token: Token): token is MarkedToken => isKnown(token) && depth < DEEPEST;
  return all(tokens.map((token) => (canDraw(token) ? drawOne<Kind>(token.type, token, inside) : token.raw)));
}
/** What is among words. */
const drawIn = (tokens: readonly Token[], how: How) => draw(tokens, { ...how, inWords: true });

const draws: Draws = {
  heading: (heading, how) => (
    <h4 ref={how.headings?.get(heading)?.place} className={LOOKS.heading}>
      {drawIn(heading.tokens, how)}
    </h4>
  ),
  paragraph: ({ tokens }, how) => all(blocksOf(tokens, how).map((block) => drawBlock(block, how))),
  list: (list, how) => {
    const { ordered, start, items, loose } = list;
    const look = ordered ? LOOKS.numbers : LOOKS.bullets;
    return createElement(
      ordered ? 'ol' : 'ul',
      { className: look, ...(start !== '' && { start }) },
      ...items.map((item) => drawItem(item, loose ? APART : '', { ...how, numbered: ordered })),
    );
  },
  list_item: ({ tokens }, how) => draw(tokens, how),
  blockquote: ({ tokens }, how) => (
    <blockquote className={LOOKS.quote}>{draw(tokens, { ...how, quoted: true })}</blockquote>
  ),
  code: ({ lang, text }, { files }) =>
    lang === 'files' && files ? (
      files(filesIn(text).filter(({ path }) => isPath(path)))
    ) : (
      <pre className={LOOKS.code}>{text}</pre>
    ),
  table: ({ header, rows }, how) => (
    <div className={`${APART} overflow-x-auto`}>
      <table className="border-collapse">
        <thead>{drawRow(header, 'th', how)}</thead>
        {createElement('tbody', null, ...rows.map((row) => drawRow(row, 'td', how)))}
      </table>
    </div>
  ),
  hr: () => <hr className="my-4 border-line" />,
  space: () => null,
  def: () => null,
  strong: ({ tokens }, how) => <strong className={LOOKS.bold}>{drawIn(tokens, how)}</strong>,
  em: ({ tokens }, how) => <em>{drawIn(tokens, how)}</em>,
  del: ({ tokens }, how) => <del>{drawIn(tokens, how)}</del>,
  codespan: ({ text }, { quoted }) => (
    <code className={`${LOOKS.codeInWords} ${quoted === true ? 'text-firm' : ''}`}>{text}</code>
  ),
  br: () => <br />,
  link: ({ href, text, tokens }, how) => {
    const to = asWritten(href);
    const record = how.record?.(to);
    // One without words of its own is called what the record is
    if (record) return <LinkedName record={record}>{text === href ? record.name : drawIn(tokens, how)}</LinkedName>;
    const words = drawIn(tokens, how);
    if (WEB.test(to)) return <WebLink href={to}>{words}</WebLink>;
    if (to.startsWith('#')) return drawToHeading(to, words, how);
    const address = isPath(to) ? how.linkTo?.(to) : undefined;
    if (address === undefined) return words;
    return (
      <a href={address} className="text-blue underline">
        {words}
      </a>
    );
  },
  image: ({ href, text, raw }, { file, inWords }) => {
    const [path, words] = [asWritten(href), asWritten(text)];
    if (inWords === true) return words === '' ? path : words;
    if (WEB.test(path)) return <WebLink href={path}>{words === '' ? path : words}</WebLink>;
    return (isPath(path) ? file?.(path, words) : undefined) ?? raw;
  },
  checkbox: ({ checked }, { numbered }) => numbered === true && (checked ? '☑\uFE0E ' : '☐\uFE0E '),
  text: (token, how) => ('tokens' in token ? draw(token.tokens, how) : asWritten(token.text)),
  escape: ({ text }) => text,
  html: ({ raw }) => raw,
};

/** It only goes there, since the address after a # says what is open. One about anything else is only its words. */
function drawToHeading(to: string, words: ReactNode, { headings = new Map() }: How) {
  const heading = headingAt(headings, to);
  if (!heading) return words;
  const go = (event: MouseEvent) => {
    event.preventDefault();
    heading.place.current?.scrollIntoView();
  };
  return (
    <a href={location.hash} onClick={go} className="text-blue underline">
      {words}
    </a>
  );
}

const WEB = /^(?:https?:\/\/|mailto:)/iu;
/** Anything else that names where it is from by itself, such as `javascript:`, `C:` or `//`, is no path in a project. */
const isPath = (to: string) => !/^(?:[a-z][a-z\d+.-]*:|[/\\])|\p{Cc}/iu.test(to);

/** A picture that is a link still opens as itself. */
const isPicture = (token: Token): boolean =>
  (token.type === 'image' && isPath(asWritten(String(token['href'])))) ||
  (token.type === 'link' && token.tokens?.length === 1 && token.tokens.every(isPicture));
const pictureIn = (token: Token): Token => (token.type === 'link' ? (token.tokens?.[0] ?? token) : token);

/** The record that a link leads to which has its line for itself. In a list it is one of several, and stays a link. */
function aloneAt(tokens: readonly Token[], at: number, { record, numbered }: How) {
  const { [at]: token, [at - 1]: before, [at + 1]: after } = tokens;
  const isAlone = /(?:^|\n[ \t]*)$/u.test(before?.raw ?? '') && /^(?:[ \t]*\n|$)/u.test(after?.raw ?? '');
  return token?.type === 'link' && isAlone && numbered === undefined
    ? record?.(asWritten(String(token['href'])))
    : undefined;
}

/** The words of a paragraph and the files and records among them, each in a block of its own. */
function blocksOf(tokens: readonly Token[], how: How) {
  const blocks: (Token[] | Linked)[] = [];
  let words: Token[] | undefined;
  for (const [at, token] of tokens.entries()) {
    const record = aloneAt(tokens, at, how);
    if (record !== undefined || (how.file && isPicture(token))) {
      blocks.push(record ?? [pictureIn(token)]);
      words = undefined;
    } else if (words) words.push(token);
    else if (token.raw.trim() !== '') blocks.push((words = [token]));
  }
  return blocks;
}

function drawBlock(tokens: Token[] | Linked, how: How) {
  if ('href' in tokens)
    return (
      <div className={APART}>
        <LinkedCard record={tokens} />
      </div>
    );
  const inside = draw(tokens, how);
  return how.file && tokens.every(isPicture) ? inside : <p className={APART}>{inside}</p>;
}

/** The box of an item stands in the place of its bullet, but after its number. */
function drawItem({ tokens, task, checked }: Tokens.ListItem, look: string, how: How) {
  const box = checked === true ? 'list-checked' : 'list-unchecked';
  return <li className={`${look} ${task && how.numbered !== true ? box : ''}`}>{draw(tokens, how)}</li>;
}

const drawRow = (cells: readonly Tokens.TableCell[], tag: 'th' | 'td', how: How) =>
  createElement('tr', null, ...cells.map(({ tokens }) => drawCell(tokens, tag, how)));

function drawCell(tokens: Token[], tag: 'th' | 'td', how: How) {
  const look = `border-b border-line py-1 pr-4 text-left align-top ${tag === 'th' ? 'font-3' : ''}`;
  return createElement(tag, { className: look }, draw(tokens, how));
}

/** Each line is one `[words](path)`, or only a path. */
function filesIn(text: string) {
  const lines = text.split('\n').filter((line) => line.trim() !== '');
  return lines.map((line) => {
    const [, words = '', path = line.trim()] = /\[([^\]]*)\]\(([^)]+)\)/u.exec(line) ?? [];
    return { path, words };
  });
}
