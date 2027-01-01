/**
 * What sentences call the types of records. For one of an extension that is its ID, since the extension can be missing. All work
 * together goes by that word, without an article.
 */
import { ALL_WORK, definitions } from './definitions.ts';
import { inWords, isWhole } from './whole-ids.ts';

const WORK = { name: ALL_WORK, many: ALL_WORK };

const typeOf = (id: string) => {
  if (id === ALL_WORK) return WORK;
  const type = definitions.types.find((one) => one.id === id);
  if (!type) throw new Error(`types.json has no type ${id}`);
  return type;
};

/** As people say it, so an update and a user story. */
const articleOf = (name: string): 'a' | 'an' => (/^(?:[aeio]|u(?![a-z][aeiou]))/iu.test(name) ? 'an' : 'a');

/** In one word. */
export const nameOf = (type: string): string => (isWhole(type) ? inWords(type) : typeOf(type).name.toLowerCase());
/** The same with its article. */
export const withArticle = (name: string): string => `${articleOf(name)} ${name}`;
export const aRecord = (type: string): string => (type === ALL_WORK ? WORK.name : withArticle(nameOf(type)));
/** Those of Glopper together, in the plural, and one of an extension, such as a story. */
export const recordsOf = (type: string): string => (isWhole(type) ? aRecord(type) : typeOf(type).many);
/** The same at the start of a sentence. */
export const sentence = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);
