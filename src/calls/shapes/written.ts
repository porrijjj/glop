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

/** Where its links lead, as they are written. What stands in code is none. */
export function linksIn(text: string): string[] {
  const all: string[] = [];
  void forLinks.walkTokens(forLinks.lexer(text), (token) => {
    if (token.type === 'link') all.push(String(token['href']).replaceAll('&amp;', '&'));
  });
  return all;
}
