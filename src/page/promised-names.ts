/** The names of `styles/names.css` that the style of an extension can count on, as `for-extensions.ts` says. */
const fills = ['', '-wash', '-fill'];
const meaning = ['blue', 'green', 'amber', 'red'].flatMap((color) => fills.map((fill) => `${color}${fill}`));
const colors = [
  'page',
  'raised',
  'sunk',
  'deep',
  'point',
  'line',
  'ink',
  'soft',
  'firm',
  'over',
  'label',
  'violet',
  ...meaning,
];

export const PROMISED: readonly string[] = [
  ...['0', '1', '2', '3', '4', '5', '6', 'side', 'column', 'control-1', 'control-2', 'control-3'].map(
    (name) => `--spacing-${name}`,
  ),
  ...['1', '2', '3', 'full'].map((name) => `--radius-${name}`),
  ...['1', '2', '3', '4'].map((name) => `--text-${name}`),
  ...['weight-1', 'weight-2', 'weight-3', 'words', 'mono'].map((name) => `--font-${name}`),
  ...['1', '2'].map((name) => `--leading-${name}`),
  ...colors.map((name) => `--color-${name}`),
  // For what can be pressed on a card, which lies over the link of that
  '--z-index-beside',
  // Where its file is open: what the name over its corner takes
  '--room-above',
  // Where that stands between other things: its margin and its height
  '--room-around',
  '--tallest',
  // In `Fitted`: the size of what is seen through it
  '--wide',
  '--high',
];
