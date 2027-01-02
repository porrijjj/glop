/** Reads Markdown the same way for whoever draws it and whoever looks for what it leads to. */
import { Marked, type Token, type TokenizerExtension } from 'marked';
import { linkIn } from './record-link.ts';

const START = /glopper:\/\//iu;
/** It ends where a sentence goes on. */
const BARE = /^glopper:\/\/[^\s<>()[\]"'`*]*[^\s<>()[\]"'`*.,;:!?_~]/iu;

/** A record link is one without any signs around it too, since that is how somebody pastes it. */
const recordLink: TokenizerExtension = {
  name: 'record-link',
  level: 'inline',
  start: (text) => {
    const at = text.search(START);
    return at < 0 ? undefined : at;
  },
  tokenizer(text) {
    const [raw = ''] = BARE.exec(text) ?? [];
    return linkIn(raw) && !this.lexer.state.inLink
      ? { type: 'link', raw, href: raw, title: null, text: raw, tokens: [{ type: 'text', raw, text: raw }] }
      : undefined;
  },
};

const marked = new Marked({ extensions: [recordLink] });

export const tokensIn = (text: string): Token[] => marked.lexer(text);

/** Whether it can have a link to a record in it. Nearly no text does, so nobody has to read the others. */
export const couldLink = (text: string): boolean => START.test(text);

const nothing = (): undefined => {};
/** Leaves out what is bold or struck through. It changes no link, and a text with many signs for it takes very long. */
const forLinks = new Marked({ extensions: [recordLink], tokenizer: { emStrong: nothing, del: nothing } });

/** An address as somebody wrote it. */
const asWritten = (href: string) => href.replaceAll('&amp;', '&');

/** Where the one of these tokens of a paragraph leads, if it is a link that has its line for itself. */
export function aloneIn(tokens: readonly Token[], at: number): string | undefined {
  const { [at]: token, [at - 1]: before, [at + 1]: after } = tokens;
  const isAlone = /(?:^|\n[ \t]*)$/u.test(before?.raw ?? '') && /^(?:[ \t]*\n|$)/u.test(after?.raw ?? '');
  return token?.type === 'link' && isAlone ? String(token['href']) : undefined;
}

/** With something else in place of each link alone on its line, where `instead` has it. In a list or a quote a link stays one. */
export function withAlone(text: string, instead: (link: string) => string | undefined): string {
  const blocks = forLinks.lexer(text).map((block) => {
    if (block.type !== 'paragraph') return block.raw;
    const tokens = block.tokens ?? [];
    const words = tokens.map(({ raw }, at) => {
      const link = aloneIn(tokens, at);
      return (link === undefined ? undefined : instead(asWritten(link))) ?? raw;
    });
    return words.join('') + block.raw.slice(tokens.reduce((sum, { raw }) => sum + raw.length, 0));
  });
  return blocks.join('');
}

/** Where its links lead, as they are written. What stands in code is none. */
export function linksIn(text: string): string[] {
  const all: string[] = [];
  void forLinks.walkTokens(forLinks.lexer(text), (token) => {
    if (token.type === 'link') all.push(asWritten(String(token['href'])));
  });
  return all;
}
