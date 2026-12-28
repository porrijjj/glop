/** Makes what a call takes from what somebody typed after its name. */
import { isLink, linkIn } from '#calls/shapes/record-link.ts';
import { Mistyped } from './mistyped.ts';
import { type Form, nameOf, type Option, type Options, wordFor } from './options.ts';

/** They take a value away, such as whoever works on something. */
const NOTHING = new Set(['none', 'nobody']);
/** Stands for the text that comes in, which so needs no quotes. */
const INPUT = '-';
/** What every call names a comment with. */
const COMMENT = 'comment';

/** What a value can come from besides what was typed. */
interface From {
  /** Reads the text that comes in. */
  readonly input: () => string;
  /** Reads a file that somebody names in place of JSON. */
  readonly file: (name: string) => string;
}

/** What was typed for one value of a call. */
interface Said {
  readonly field: string;
  /** Its name in there, when the call takes values by names of their own. */
  readonly under?: string;
  readonly form: Form;
  readonly texts: readonly string[];
}

class Reading {
  readonly #options: Options;
  readonly #said = new Map<string, Said>();
  #words = 0;
  /** The last option that named one of several files. */
  #several?: string;
  /** The same, when it came after the first of the files that are only words. */
  #between?: string;

  constructor(options: Options) {
    this.#options = options;
  }

  get said(): Said[] {
    return [...this.#said.values()];
  }

  #add(one: Omit<Said, 'texts'>, said: string, name: string): void {
    const text = one.field === COMMENT ? (linkIn(said)?.comment ?? said) : said;
    const key = JSON.stringify([one.field, one.under ?? []].flat());
    const before = this.#said.get(key)?.texts ?? [];
    if (before.length > 0 && !one.form.isMany) throw new Mistyped(`${name} accepts only one value`);
    this.#said.set(key, { ...one, texts: [...before, text] });
    if (one.form.isRecord) this.#linked(text);
  }

  /** A link to a comment says both the record and the comment, so nobody types that one again. */
  #linked(text: string): void {
    if (!isLink(text)) return;
    const link = linkIn(text);
    if (!link) throw new Mistyped(`${text} is not a complete link. Copy it again`);
    const { comment } = link;
    if (comment === undefined) return;
    const { words, named } = this.#options;
    const option = [...words, ...named].find(({ field }) => field === COMMENT);
    if (!option)
      throw new Mistyped(`${text} points to a comment. For its record, use ${text.slice(0, text.lastIndexOf('/'))}`);
    if (option === words[this.#words]) this.#words += 1;
    this.#add({ field: COMMENT, form: option }, comment, COMMENT);
  }

  word(text: string): void {
    const { words, takesRest } = this.#options;
    const option = words[this.#words] ?? (takesRest ? words.at(-1) : undefined);
    if (!option) {
      const names = words.map(({ field }) => wordFor(field)).join(' ');
      const why =
        names === '' ? `Unexpected argument: ${text}` : `Expected ${names}; put quotes around values with spaces`;
      // A shell makes several words of one with a wildcard
      const again = this.#several === undefined ? '' : `. To pass multiple files, repeat ${this.#several} for each`;
      throw new Mistyped(`${why}${again}`);
    }
    // It can also come from a wildcard after that option, which a shell made several words of
    if (option.isPath && this.#between !== undefined)
      throw new Mistyped(
        `List all main files together, not before and after ${this.#between}. Repeat ${this.#between} for each ${this.#between.replaceAll(/^--|s$/gu, '')}`,
      );
    const { field } = option;
    const before = this.#said.get(JSON.stringify([field]))?.texts ?? [];
    this.#words += 1;
    // A text that takes all the rest is still one text, such as the words to search for
    if (takesRest && !option.isMany && option === words.at(-1))
      this.#said.set(JSON.stringify([field]), { field, form: option, texts: [[...before, text].join(' ')] });
    else this.#add({ field, form: option }, text, wordFor(field));
  }

  /** `value` gives what stands after it. */
  option(name: string, value: () => string): void {
    const { named, words, others } = this.#options;
    const all = [...named, ...words];
    const option =
      all.find(({ field }) => nameOf(field) === name) ??
      // Each time it is typed it is one of several, so `--mention` is as good as `--mentions`
      all.find(({ field, isMany }) => isMany && nameOf(field) === `${name}s`);
    if (option) this.#given(option, option.isFlag ? '' : value(), name);
    else if (others?.pairs) this.#add({ field: others.field, under: name.slice(2), form: others.pairs }, value(), name);
    else throw new Mistyped(`Unknown option: ${name}`);
  }

  #given({ pairs, ...option }: Option, text: string, name: string): void {
    const { field } = option;
    if (!pairs) {
      this.#add({ field, form: option }, text, name);
      if (!option.isMany || !option.isPath) return;
      this.#several = name;
      if (this.#words >= this.#options.words.length) this.#between = name;
      return;
    }
    const at = signIn(text, pairs);
    if (at < 1) throw new Mistyped(`Invalid ${name} value: ${text}. Use ${pairs.isJson ? 'FILE=JSON' : 'NAME=VALUE'}`);
    const under = text.slice(0, at).trim();
    this.#add({ field, under, form: pairs }, text.slice(at + 1).trim(), `${name} ${under}`);
  }
}

/** Where the name of a file ends and what is said about it begins. An address can have such signs of its own. */
function signIn(text: string, { isJson }: Form): number {
  if (!isJson) return text.indexOf('=');
  const json = text.search(/=\s*\{/u);
  if (json >= 0) return json;
  return text.includes('://') ? text.lastIndexOf('=') : text.indexOf('=');
}

/** Sorts what was typed. */
function read(options: Options, argv: readonly string[]): Said[] {
  const reading = new Reading(options);
  const rest = [...argv];
  for (let text = rest.shift(); text !== undefined; text = rest.shift()) {
    const [name = '', ...given] = text.split('=');
    if (text === '--') for (const word of rest.splice(0)) reading.word(word);
    else if (text.startsWith('--'))
      reading.option(name, () => {
        if (given.length > 0) return given.join('=');
        const value = rest.shift();
        if (value === undefined || value.startsWith('--')) throw new Mistyped(`${name} requires a value`);
        return value;
      });
    else reading.word(text);
  }
  return reading.said;
}

/** Without quotes, as in needs-changes. */
const isLike = (choice: string, said: string) =>
  [said, said.replaceAll('-', ' ')].some((one) => one.toLowerCase() === choice.toLowerCase());

/** A text such as 007 is no number. */
const numberIn = (text: string) => (String(Number(text)) === text ? Number(text) : text);

function parsed(text: string, name: string, more = ''): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Mistyped(`${name} must be valid JSON${more}`);
  }
}

/** What is said about one of several, as JSON or as the name of a file with it. */
function parsedPair(text: string, name: string, { input, file }: From): unknown {
  if (text === INPUT) return parsed(input(), name);
  if (text === '') throw new Mistyped(`${name} requires a value. Pass JSON or a JSON file path`);
  if (!text.startsWith('{')) return parsed(file(text), text);
  const again = `. If your shell strips quotes, save the JSON to a file and pass ${name}=info.json`;
  return parsed(text, name, `: ${text}${again}`);
}

function valueOf({ field, under, form, texts }: Said, from: From): unknown {
  const { isFlag, isJson, isAlsoText, isMany, isNothing, isNumber, oneOf } = form;
  if (isFlag) return true;
  const [first = '', ...others] = texts;
  if (others.length === 0 && NOTHING.has(first)) {
    if (isNothing) return null;
    if (isMany && under === undefined) return [];
  }
  const values = texts.map((text) => {
    if (isJson && under !== undefined) return parsedPair(text, `${nameOf(field)} ${under}`, from);
    const said = text === INPUT ? from.input() : text;
    if (isJson && !(isAlsoText && !said.trimStart().startsWith('{'))) return parsed(said, nameOf(field), `: ${said}`);
    const known = oneOf?.find((one) => isLike(one, said));
    return known ?? (isNumber ? numberIn(said) : said);
  });
  return isMany ? values : values[0];
}

export function takesFrom(options: Options, argv: readonly string[], from: From): Record<string, unknown> {
  const said = read(options, argv);
  const lacking = options.words.find(({ field, isNeeded }) => isNeeded && !said.some((one) => one.field === field));
  if (lacking) throw new Mistyped(`Missing ${wordFor(lacking.field)}`);
  const takes: Record<string, unknown> = {};
  for (const [field, all] of Map.groupBy(said, (one) => one.field)) {
    const [one] = all;
    if (one?.under === undefined) takes[field] = one && valueOf(one, from);
    else takes[field] = Object.fromEntries(all.map((each) => [each.under, valueOf(each, from)]));
  }
  return takes;
}

/** The project that the record is in, when somebody names it by a link. */
export function linkedIn({ words, named }: Options, takes: Readonly<Record<string, unknown>>): string | undefined {
  const field = [...words, ...named].find((one) => one.isRecord)?.field;
  return field === undefined ? undefined : linkIn(String(takes[field]))?.project;
}
