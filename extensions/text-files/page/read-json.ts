/** Reads JSON into the lines it is shown in: every part of it further in than what holds it, and short lists on one line. */
import type { Piece } from './kinds.ts';

export interface JsonLine {
  /** How many things it is in. */
  readonly depth: number;
  readonly pieces: Piece[];
  /** The line of the file that it starts in, from 1. */
  readonly number: number;
  /** Where something begins here that ends in a later line: that line. */
  end?: number;
}

export interface Mistake {
  /** The line of the file, from 1. */
  readonly number: number;
  /** The end of a sentence, such as "a value is missing". */
  readonly says: string;
  /** The text ends there. */
  readonly atEnd: boolean;
}

export interface Read {
  readonly lines: readonly JsonLine[];
  readonly mistake?: Mistake;
}

/** The longest list on one line, in letters. */
const SHORT = 80;
/** In quotes: any letter but a quote, a \ and what no keyboard has, and what a \ can stand before. */
const TOKEN =
  /[ \t\r\n]*(?:(?<text>"[ !#-[\]-\u{10FFFF}]*(?:\\(?:["\\/bfnrt]|u[\da-fA-F]{4})[ !#-[\]-\u{10FFFF}]*)*")|(?<value>-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?(?![\w.])|(?:true|false|null)\b)|(?<sign>[[\]{},:]))/uy;

type Wants = 'value' | 'first value' | 'name' | 'first name' | 'colon' | 'next' | 'end';

interface Open {
  readonly closes: ']' | '}';
  /** The line it begins in. */
  readonly at: number;
  /** It holds something that holds something itself. */
  deep: boolean;
}

/** One token after another, since something can be in more things than a browser can call functions. */
class Reader {
  readonly lines: JsonLine[] = [];
  readonly #text: string;
  readonly #open: Open[] = [];
  #wants: Wants = 'value';
  /** The end of what was read last. */
  #at = 0;
  /** The line of the file it is in, and where that ends. */
  #number = 1;
  #next: number;

  constructor(text: string) {
    this.#text = text;
    this.#next = text.indexOf('\n');
  }

  read(): Read {
    for (;;) {
      TOKEN.lastIndex = this.#at;
      const found = TOKEN.exec(this.#text);
      const { text, value, sign } = found?.groups ?? {};
      const token = text ?? value ?? sign;
      if (token === undefined) return this.#over();
      const end = TOKEN.lastIndex;
      const number = this.#lineAt(end - token.length);
      const isTaken =
        sign === undefined
          ? this.#take([token, text === undefined ? 'value' : 'text'], number)
          : this.#sign(sign, number);
      if (!isTaken) return this.#wrong(end - token.length, sign);
      this.#at = end;
    }
  }

  #lineAt(at: number): number {
    while (this.#next !== -1 && this.#next < at) {
      this.#number += 1;
      this.#next = this.#text.indexOf('\n', this.#next + 1);
    }
    return this.#number;
  }

  /** Nothing more can be read: that is the end, or something is wrong. */
  #over(): Read {
    const rest = /\S/u.exec(this.#text.slice(this.#at));
    if (!rest && this.#wants === 'end') return { lines: this.lines };
    return this.#wrong(rest ? this.#at + rest.index : this.#text.length);
  }

  #wrong(at: number, sign?: string): Read {
    const atEnd = at === this.#text.length;
    const closes = this.#open.at(-1)?.closes ?? '';
    const isExtra = this.#wants === 'name' || (this.#wants === 'value' && this.#text[this.#at - 1] === ',');
    // What is missing belongs to the end of what is before it, and anything else is wrong itself
    const isBefore = this.#wants === 'next' || this.#wants === 'colon' || atEnd || (isExtra && sign === closes);
    const own = this.#text[at] === '"' && !['next', 'colon', 'end'].includes(this.#wants);
    const missing: Record<Wants, string> = {
      value: 'a value is missing',
      'first value': 'a value or ] is missing',
      name: 'a name in quotes is missing',
      'first name': 'a name in quotes or } is missing',
      colon: 'a colon is missing',
      next: `a comma or ${closes} is missing`,
      end: 'there is extra content after the end',
    };
    let says = missing[this.#wants];
    if (own) says = 'text in quotes is missing its closing quote, or has a misplaced \\';
    if (isExtra && sign === closes) says = 'there is an extra comma at the end';
    const number = isBefore ? this.#text.slice(0, this.#at).split('\n').length : this.#lineAt(at);
    return { lines: this.lines, mistake: { number, says, atEnd } };
  }

  /** A text or a value, which is the name of one where that is missing. */
  #take(piece: Piece, number: number): boolean {
    const isName = this.#wants === 'name' || this.#wants === 'first name';
    if (isName) {
      if (piece[1] !== 'text') return false;
      this.lines.push({ depth: this.#open.length, pieces: [[piece[0], 'name']], number });
      this.#wants = 'colon';
      return true;
    }
    if (this.#wants !== 'value' && this.#wants !== 'first value') return false;
    this.#value(piece, number);
    this.#done();
    return true;
  }

  /** In the line of its name, or in one of its own. */
  #value(piece: Piece, number: number): void {
    const last = this.lines.at(-1);
    if (this.#open.at(-1)?.closes === '}' && last) last.pieces.push(piece);
    else this.lines.push({ depth: this.#open.length, pieces: [piece], number });
  }

  #done(): void {
    this.#wants = this.#open.length === 0 ? 'end' : 'next';
  }

  #sign(sign: string, number: number): boolean {
    const open = this.#open.at(-1);
    if (sign === '{' || sign === '[') return this.#begin(sign, number);
    if (sign === ':' && this.#wants === 'colon') {
      this.lines.at(-1)?.pieces.push([': ', 'plain']);
      this.#wants = 'value';
      return true;
    }
    if (sign === ',' && this.#wants === 'next') {
      this.lines.at(-1)?.pieces.push([',', 'plain']);
      this.#wants = open?.closes === '}' ? 'name' : 'value';
      return true;
    }
    const canClose = this.#wants === 'next' || this.#wants === 'first name' || this.#wants === 'first value';
    if (!open || sign !== open.closes || !canClose) return false;
    this.#close(open, number);
    return true;
  }

  #begin(sign: '{' | '[', number: number): boolean {
    if (this.#wants !== 'value' && this.#wants !== 'first value') return false;
    this.#value([sign, 'plain'], number);
    const around = this.#open.at(-1);
    if (around) around.deep = true;
    this.#open.push({ closes: sign === '{' ? '}' : ']', at: this.lines.length - 1, deep: false });
    this.#wants = sign === '{' ? 'first name' : 'first value';
    return true;
  }

  #close({ closes, at, deep }: Open, number: number): void {
    this.#open.pop();
    const first = this.lines[at];
    if (!first) return;
    // Every one in a short list has at least a letter
    const canBeShort = closes === ']' && !deep && this.lines.length - at < SHORT;
    const inside = canBeShort ? this.lines.slice(at + 1) : [];
    if (this.lines.length === at + 1 || (canBeShort && lengthOf([first, ...inside]) < SHORT)) {
      this.lines.length = at + 1;
      for (const [i, { pieces }] of inside.entries()) {
        if (i > 0) first.pieces.push([' ', 'plain']);
        first.pieces.push(...pieces);
      }
      first.pieces.push([closes, 'plain']);
    } else {
      first.end = this.lines.length;
      this.lines.push({ depth: this.#open.length, pieces: [[closes, 'plain']], number });
    }
    this.#done();
  }
}

const lengthOf = (lines: readonly JsonLine[]): number =>
  lines.reduce((sum, { pieces }) => pieces.reduce((all, [words]) => all + words.length, sum + 1), 0);

export const readJson = (text: string): Read => new Reader(text).read();
