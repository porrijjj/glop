/** Finds items by the words somebody typed. */
import type { Columns } from './columns.ts';
import type { Gathered } from './gathered.ts';
import type { Option } from './options.ts';
import { CATEGORY, isSubtype } from './properties.ts';
import { every, some, type Test } from './scope.ts';

/** Has this word in its own text, in the name of a choice it has, or in the name of the record it is about. */
function hasWord(word: string, gathered: Gathered, columns: Columns): Test {
  const { kinds, properties } = gathered.collection;
  const said = columns.found(
    `kind in (select value from json_each(?))
      and (instr(said, ?) > 0 or record in (select id from items where kind <> 'activity' and instr(called, ?) > 0))`,
    JSON.stringify(kinds),
    word,
    word,
  );
  // An event has only the IDs of what it names, so what it says to somebody is looked through here
  const says = kinds.includes('activity') ? columns.said() : [];
  const saying = says.filter((one) => gathered.withNames(one).toLowerCase().includes(word));
  const named = columns.found("kind = 'activity' and name in (select value from json_each(?))", JSON.stringify(saying));
  const isFit = ({ name }: Option) => name.toLowerCase().includes(word);
  // The status category says nothing more than the status, so nobody looks for it, or for what only the record says, besides its subtype
  const chosen = properties
    .filter((one) => one.kind === 'choice' && one.id !== CATEGORY && (one.ofRecord === undefined || isSubtype(one)))
    .map((property) => [property.id, gathered.options(property).filter(isFit)] as const)
    .filter(([, fit]) => fit.length > 0);
  return some([
    (item) => said.has(item) || named.has(item),
    ...chosen.map(([id, fit]) =>
      gathered.asks.has(
        id,
        fit.map((option) => option.id),
      ),
    ),
  ]);
}

/** The words somebody looks for, as they stand in the cache. */
export const searched = (words: string): string[] =>
  words
    .toLowerCase()
    .split(/\s+/u)
    .filter((word) => word !== '');

/** Has every one of these words somewhere. */
export const hasWords = (words: string, gathered: Gathered): Test =>
  every(searched(words).map((word) => hasWord(word, gathered, gathered.columns)));
