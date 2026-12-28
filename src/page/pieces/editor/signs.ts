/** The ways to write words, from those that change least. What would else be a mark gets a stop before it. */

/** Puts a stop before what would else be a mark. */
export type Stops = (text: string, isStart: boolean) => string;
export interface Way {
  readonly stops: Stops;
  /** What stands around leaning words. Two of the same kind beside each other can only be told apart by their signs. */
  readonly italic: '*' | '_';
}

const STOP = '\\';
const SIGNS = [
  /[\\`]/gu,
  /[*]/gu,
  /_/gu,
  /~/gu,
  /[[\]]/gu,
  /</gu,
  /&/gu,
  /[|]/gu,
  /#/gu,
  /!/gu,
  /:(?=\/\/)|(?<=www)\.|@/gu,
];
const ANY = /[\\`*_~[\]<&|#!@]|:(?=\/\/)|(?<=www)\./gu;
/** What makes something else of a line that starts with it. */
const STARTS = /^(?<number>\d*)(?=[-+*#>=.)~`|]|:-)/u;
const none: Stops = (text) => text;
const before =
  (signs: RegExp): Stops =>
  (text) =>
    text.replaceAll(signs, (sign) => STOP + sign);
const atStart: Stops = (text, isStart) => (isStart ? text.replace(STARTS, (number) => number + STOP) : text);
const everywhere: Stops = (text, isStart) => {
  const all = before(ANY)(text, isStart);
  return all.startsWith(STOP) ? all : atStart(all, isStart);
};

export const WAYS = [none, atStart, ...SIGNS.map(before), everywhere].flatMap((stops): Way[] => [
  { stops, italic: '*' },
  { stops, italic: '_' },
]);
/** Exactly as it stands in the box. */
export const PLAIN: Way = { stops: none, italic: '*' };
/** For when none of them works. */
export const SAFEST: Way = { stops: everywhere, italic: '*' };
