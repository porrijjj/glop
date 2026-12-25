/** Text with formatting, as people and agents write it. All of it is drawn as text, so nothing in it can run. */
import { lexer, type MarkedToken, type Token, type Tokens } from 'marked';
import { createElement, Fragment, useMemo, type ReactNode } from 'react';
import { WebLink } from './web-link.tsx';

interface Props {
  /** Markdown. */
  text: string;
  /** Draws a file at its place in the text, from its path and the words that go with it. */
  file?: (path: string, words: string) => ReactNode;
  /** Draws a block marked `files`. */
  files?: (files: readonly { path: string; words: string }[]) => ReactNode;
  /** The address a link inside the project goes to. Without one only its words show. */
  linkTo?: (path: string) => string | undefined;
  /** Its lines are as long as its place, as in a log. */
  wide?: boolean;
}

interface How extends Omit<Props, 'text' | 'wide'> {
  /** It stands in a quote, which is quieter. */
  quoted?: boolean;
}

export function Markdown({ text, wide = false, ...how }: Props) {
  const tokens = useMemo(() => lexer(text), [text]);
  return <div className={`wrap-anywhere ${wide ? '' : 'max-w-words'}`}>{draw(tokens, how)}</div>;
}

type Kinds = { [One in MarkedToken as One['type']]: One };
type Kind = keyof Kinds;
type Draws = { [One in Kind]: (token: Kinds[One], how: How) => ReactNode };

/** What a text says never changes under it, so its pieces need no names. */
const all = (pieces: readonly ReactNode[]) => createElement(Fragment, null, ...pieces);

const isKnown = (token: Token): token is MarkedToken => token.type in draws;
const drawOne = <One extends Kind>(kind: One, token: Kinds[One], how: How) => draws[kind](token, how);
const draw = (tokens: readonly Token[] = [], how: How = {}): ReactNode =>
  all(tokens.map((token) => (isKnown(token) ? drawOne<Kind>(token.type, token, how) : token.raw)));

/** A little room above it, but none above the first. */
const APART = 'mt-2 first:mt-0';

const draws: Draws = {
  heading: ({ tokens }, how) => <h4 className="mt-4 font-3 first:mt-0">{draw(tokens, how)}</h4>,
  paragraph: ({ tokens }, how) => all(blocksOf(tokens, how).map((block) => drawBlock(block, how))),
  list: (list, how) => {
    const { ordered, start, items, loose } = list;
    const look = `${APART} pl-5 ${ordered ? 'list-decimal' : 'list-disc'}`;
    return createElement(
      ordered ? 'ol' : 'ul',
      { className: look, ...(start !== '' && { start }) },
      ...items.map((item) => drawItem(item, loose ? APART : '', how)),
    );
  },
  list_item: ({ tokens }, how) => draw(tokens, how),
  blockquote: ({ tokens }, how) => (
    <blockquote className={`${APART} beside-line text-soft`}>{draw(tokens, { ...how, quoted: true })}</blockquote>
  ),
  code: ({ lang, text }, { files }) =>
    lang === 'files' && files ? (
      files(filesIn(text))
    ) : (
      <pre className={`${APART} rounded-2 bg-sunk px-3 py-2 font-mono text-2 whitespace-pre-wrap`}>{text}</pre>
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
  strong: ({ tokens }, how) => <strong className="font-3">{draw(tokens, how)}</strong>,
  em: ({ tokens }, how) => <em>{draw(tokens, how)}</em>,
  del: ({ tokens }, how) => <del>{draw(tokens, how)}</del>,
  codespan: ({ text }, { quoted }) => (
    <code className={`rounded-1 bg-sunk px-1 font-mono text-2 ${quoted === true ? 'text-firm' : ''}`}>{text}</code>
  ),
  br: () => <br />,
  link: ({ href, tokens }, how) => {
    const words = draw(tokens, how);
    if (/^https?:\/\//u.test(href)) return <WebLink href={href}>{words}</WebLink>;
    const address = how.linkTo?.(href);
    if (address === undefined) return words;
    return (
      <a href={address} className="text-blue underline">
        {words}
      </a>
    );
  },
  image: ({ href, text, raw }, { file }) => file?.(href, text) ?? raw,
  checkbox: ({ checked }) => (checked ? '☑ ' : '☐ '),
  text: (token, how) => ('tokens' in token ? draw(token.tokens, how) : token.text),
  escape: ({ text }) => text,
  html: ({ raw }) => raw,
};

/** The words of a paragraph and the files among them, each in a block of its own. */
function blocksOf(tokens: readonly Token[], { file }: How) {
  const blocks: Token[][] = [];
  let words: Token[] | undefined;
  for (const token of tokens) {
    if (token.type === 'image' && file) {
      blocks.push([token]);
      words = undefined;
    } else if (words) words.push(token);
    else if (token.raw.trim() !== '') blocks.push((words = [token]));
  }
  return blocks;
}

function drawBlock(tokens: Token[], how: How) {
  const inside = draw(tokens, how);
  return tokens[0]?.type === 'image' && how.file ? inside : <p className={APART}>{inside}</p>;
}

const drawItem = ({ tokens }: Tokens.ListItem, look: string, how: How) => <li className={look}>{draw(tokens, how)}</li>;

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
