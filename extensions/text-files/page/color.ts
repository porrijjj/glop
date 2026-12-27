/** Colors code away from the page, which goes on meanwhile. */
import { createJavaScriptRegexEngine } from '@shikijs/engine-javascript';
import { codeToTokensBase, createShikiPrimitive, getLastGrammarState, type ThemedToken } from '@shikijs/primitive';
import { KINDS, type Kind } from './kinds.ts';
import { languageOf } from './languages.ts';

/** What a grammar calls them, and what that is here. The later one counts, and the longer one more. */
const SCOPES: readonly (readonly [Kind, readonly string[]])[] = [
  [
    'name',
    ['entity.name', 'entity.other', 'support.function', 'support.type', 'support.class', 'meta.object-literal.key'],
  ],
  ['value', ['constant', 'support.constant', 'variable.language', 'keyword.other.unit']],
  ['keyword', ['keyword', 'storage', 'constant.language.import-export', 'punctuation.definition.keyword']],
  ['plain', ['keyword.operator.assignment', 'storage.type.function.arrow', 'punctuation']],
  ['text', ['string', 'punctuation.definition.string', 'constant.other.symbol', 'markup.inline.raw']],
  ['comment', ['comment', 'punctuation.definition.comment']],
  ['added', ['markup.inserted']],
  ['removed', ['markup.deleted']],
];
/** A theme only knows colors, so each kind is one, and the page gives it the real one. */
const colorOf = (kind: Kind) => `#${KINDS.indexOf(kind).toString(16).padStart(6, '0')}`;
const kindOf = (token: ThemedToken) => Number.parseInt(token.color?.slice(1) ?? '0', 16);

const theme = {
  name: 'glopper',
  fg: colorOf('plain'),
  bg: '#ffffff',
  settings: SCOPES.map(([kind, scope]) => ({ scope: [...scope], settings: { foreground: colorOf(kind) } })),
};
const shiki = createShikiPrimitive({ themes: [theme], langs: [], engine: createJavaScriptRegexEngine() });

/** At a time, so somebody else's code isn't kept waiting and the first lines are there at once. */
const LINES = 200;
/** In letters. Nobody wrote a longer one by hand, and it would take seconds. */
const LONGEST = 5000;

/** The pieces of a line, as how long each is and which kind it is, in turn. */
function piecesOf(line: readonly ThemedToken[]): number[] {
  const pieces: number[] = [];
  for (const token of line) {
    const kind = kindOf(token);
    const { length } = token.content;
    // Space has no color, so it goes with what is before it
    if (pieces.length > 0 && (pieces.at(-1) === kind || token.content.trim() === ''))
      pieces[pieces.length - 2] = (pieces.at(-2) ?? 0) + length;
    else pieces.push(length, kind);
  }
  return pieces;
}

const moment = () =>
  new Promise((resolve) => {
    setTimeout(resolve);
  });

export interface Asked {
  readonly id: number;
  /** The name of the file, or nothing when nobody needs it any more. */
  readonly name?: string;
  /** Its lines end with `\n`. */
  readonly text?: string;
}
export interface Colored {
  readonly id: number;
  /** The next ones. None when there are no colors for it. */
  readonly lines: readonly (readonly number[])[];
}

const wanted = new Set<number>();

async function color(id: number, name: string, text: string): Promise<void> {
  const language = languageOf(name);
  if (!language) {
    postMessage({ id, lines: [] } satisfies Colored);
    return;
  }
  const { id: lang, bring } = language;
  shiki.loadLanguageSync(...(await bring()).default);
  const all = text.split('\n');
  let state: ReturnType<typeof getLastGrammarState> | undefined;
  for (let from = 0; from < all.length && wanted.has(id); from += LINES) {
    const code = all.slice(from, from + LINES).join('\n');
    const how = { lang, theme: theme.name, tokenizeMaxLineLength: LONGEST, ...(state && { grammarState: state }) };
    const tokens = codeToTokensBase(shiki, code, how);
    state = getLastGrammarState(shiki, tokens);
    postMessage({ id, lines: tokens.map(piecesOf) } satisfies Colored);
    await moment();
  }
}

addEventListener('message', ({ data: { id, name, text } }: MessageEvent<Asked>) => {
  if (name === undefined || text === undefined) wanted.delete(id);
  else {
    wanted.add(id);
    // Without its colors, code is still there to read
    void color(id, name, text).catch(() => {
      wanted.delete(id);
      postMessage({ id, lines: [] } satisfies Colored);
    });
  }
});
