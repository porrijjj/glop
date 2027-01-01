/** What a button looks like, also where one is drawn by something else, such as an option of a question. */

/** A low one, for what stands in a row under or over words. */
export const SMALL = {
  off: 'min-h-control-1 rounded-2 border border-line bg-raised text-1 hover:bg-sunk',
  bare: 'min-h-control-1 rounded-2 border border-transparent text-1 hover:bg-sunk',
  on: 'min-h-control-1 rounded-2 border border-transparent bg-blue-wash text-1 text-blue',
};

/** `main` is the one thing to do here, and `danger` is that when it takes something away, which only a `Prompt` has. `plain` has no edge, `chip` is part of a filter that is on, and `link` and `inside` stand among words.
 * `small` is a low one, and `bare` is that without an edge. */
export const looks = {
  usual: 'min-h-control-2 rounded-2 border border-line bg-raised text-2 hover:bg-sunk',
  main: 'min-h-control-2 rounded-2 border border-transparent bg-blue-wash text-2 text-blue hover:bg-point-on',
  danger: 'min-h-control-2 rounded-2 border border-transparent bg-red-wash text-2 text-red hover:bg-point-danger',
  plain: 'min-h-control-2 rounded-2 border border-transparent text-2 hover:bg-sunk',
  chip: 'min-h-control-2 rounded-2 border border-transparent text-2 hover:bg-deep',
  inside: '-my-1 ml-1 min-h-control-1 rounded-2 text-2 text-ink hover:bg-sunk',
  small: SMALL.off,
  bare: SMALL.bare,
  link: 'min-h-control-1 text-1 text-blue hover:underline',
};
/** One that is on is blue, whatever look it has. */
export const ON = 'min-h-control-2 rounded-2 border border-transparent bg-blue-wash text-2 text-blue';
