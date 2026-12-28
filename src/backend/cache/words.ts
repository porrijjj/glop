/** Finds items by the words somebody typed. */
import type { Columns } from './columns.ts';
import type { Gathered, Option } from './gathered.ts';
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
  const isFit = ({ name }: Option) => name.toLowerCase().includes(word);
  // The status category says nothing more than the status, so nobody looks for it, or for what only the record says
  const chosen = properties
    .filter(({ id, kind, ofRecord }) => kind === 'choice' && id !== 'status-category' && ofRecord === undefined)
    .map((property) => [property.id, gathered.options(property).filter(isFit)] as const)
    .filter(([, fit]) => fit.length > 0);
  return some([
    (item) => said.has(item),
    ...chosen.map(([id, fit]) =>
      gathered.asks.has(
        id,
        fit.map((option) => option.id),
      ),
    ),
  ]);
}

/** Has every one of these words somewhere. */
export const hasWords = (words: string, gathered: Gathered): Test =>
  every(
    words
      .toLowerCase()
      .split(/\s+/u)
      .filter((word) => word !== '')
      .map((word) => hasWord(word, gathered, gathered.columns)),
  );
