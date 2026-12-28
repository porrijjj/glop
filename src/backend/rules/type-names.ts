/** What sentences call the types of records. For one of an extension that is its ID, since the extension can be missing. */
import { definitions } from './definitions.ts';
import { inWords, isWhole } from './whole-ids.ts';

const typeOf = (id: string) => {
  const type = definitions.types.find((one) => one.id === id);
  if (!type) throw new Error(`types.json has no type ${id}`);
  return type;
};

/** As people say it, so an update and a user story. */
const articleOf = (name: string): 'a' | 'an' => (/^(?:[aeio]|u(?![a-z][aeiou]))/iu.test(name) ? 'an' : 'a');

/** One word, such as task. */
export const nameOf = (type: string): string => (isWhole(type) ? inWords(type) : typeOf(type).name.toLowerCase());
/** Such as a task or an epic. */
export const aRecord = (type: string): string => `${articleOf(nameOf(type))} ${nameOf(type)}`;
/** Those of Glopper together, such as tasks, and one of an extension, such as a story. */
export const recordsOf = (type: string): string => (isWhole(type) ? aRecord(type) : typeOf(type).many);
/** The same at the start of a sentence. */
export const sentence = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);
