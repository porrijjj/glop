/**
 * The record link that somebody copies on the page and gives to an agent: `glopper://PROJECT/WORDS-ID`, and `/COMMENT`
 * after that for a comment or a reply. Only the IDs say what it is, so it still works once the record has another name.
 */

/** The form of every ID that Glopper makes. */
export const MADE = /^[2-9bcdfghjkmnpqrstvwxz]{10}$/u;
const LENGTH = 10;
const LONGEST_NAME = 40;

const inHyphens = (name: string): string =>
  name
    .normalize('NFKD')
    .toLowerCase()
    .replaceAll(/\p{M}/gu, '')
    .replaceAll(/[^a-z0-9]+/gu, '-');
const withoutEnds = (words: string): string => words.replaceAll(/^-+|-+$/gu, '');

/** A name in small letters, digits and hyphens. Nothing is left of one without such letters. */
export const inWords = (name: string): string => withoutEnds(inHyphens(name).slice(0, LONGEST_NAME));

/**
 * What a project is called where an address has its host, by its ID. A name without such letters is written the way
 * websites write it there, such as `xn--5rtp51g`.
 */
export function hostFor(project: string): string {
  const words = withoutEnds(inHyphens(project));
  if (words !== '') return words;
  try {
    return new URL(`http://${project.trim().replaceAll(/\s+/gu, '-')}`).hostname;
  } catch {
    return 'project';
  }
}

export interface RecordLink {
  /** What `hostFor` makes of its ID on this computer. */
  readonly project: string;
  /** Its ID. */
  readonly record: string;
  /** The ID of a comment on it, or of a reply. */
  readonly comment?: string | undefined;
}

const START = 'glopper://';

const codeOf = (sign: string) => `%${(sign.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(2, '0')}`;
/** Without a space or a sign that ends a word somewhere, and otherwise as people know it. */
const whole = (text: string) =>
  text.replaceAll(/[^\p{L}\p{M}\p{N}._-]/gu, (sign) => (sign < '\u{80}' ? codeOf(sign) : encodeURIComponent(sign)));

/** What an extension brings has an ID of words already. */
export function linkTo({ project, record, comment }: RecordLink, name: string): string {
  const words = MADE.test(record) ? inWords(name) : '';
  const parts = [
    hostFor(project),
    `${words && `${words}-`}${whole(record)}`,
    ...(comment === undefined ? [] : [comment]),
  ];
  return `${START}${parts.join('/')}`;
}

/** The ID at the end of a name, after the words that say for people what it is. */
export function idAtEnd(name: string): string | undefined {
  const id = name.slice(-LENGTH);
  const before = name.at(-LENGTH - 1);
  return MADE.test(id) && (before === undefined || before === '-') ? id : undefined;
}

/** Whether it begins like one, also when the rest of it got lost. */
export const isLink = (text: string): boolean => text.toLowerCase().startsWith(START);

/** None when it is anything else. */
export function linkIn(text: string): RecordLink | undefined {
  const [project = '', record = '', comment, ...more] = isLink(text) ? text.slice(START.length).split('/') : [];
  if (project === '' || record === '' || more.length > 0 || (comment !== undefined && !MADE.test(comment)))
    return undefined;
  try {
    return { project: project.toLowerCase(), record: idAtEnd(record) ?? decodeURIComponent(record), comment };
  } catch {
    return undefined;
  }
}

/** The ID of the record in a link, or what somebody calls it. */
export const recordIn = (called: string): string => linkIn(called)?.record ?? called;
