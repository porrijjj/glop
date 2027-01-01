/** Reads Markdown the same way for whoever draws it and whoever looks for what it leads to. */
import { Marked, type Token, type TokenizerExtension } from 'marked';
import { linkIn } from './record-link.ts';

const START = 'glopper://';
/** It ends where a sentence goes on. */
const BARE = /^glopper:\/\/[^\s<>()[\]"'`*]*[^\s<>()[\]"'`*.,;:!?_~]/iu;

/** A record link is one without any signs around it too, since that is how somebody pastes it. */
const recordLink: TokenizerExtension = {
  name: 'record-link',
  level: 'inline',
  start: (text) => {
    const at = text.toLowerCase().indexOf(START);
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

/** Nearly no text has a link to a record or a guide in it, so only those that could are read. */
const COULD_LEAD = /glopper:\/\/|\.md/iu;

/** Where its links to records and Markdown files lead, as they are written. What stands in code is none. */
export function linksIn(text: string): string[] {
  const all: string[] = [];
  if (!COULD_LEAD.test(text)) return all;
  void marked.walkTokens(tokensIn(text), (token) => {
    if (token.type === 'link') all.push(String(token['href']).replaceAll('&amp;', '&'));
  });
  return all;
}
