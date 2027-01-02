/**
 * What stands where in Look dev, and which pieces of the page each part explains. A part is the file with its name in the
 * folder of its tab, with what it is for, its examples and its rules. Every piece belongs to exactly one, and a test says
 * when one is missing.
 *
 * Whoever makes a new piece looks for the component that it is a part of. Only something that none of them can be is a new
 * component. Whatever is made of several components is a pattern.
 */

/** The components in their groups, each with its pieces. */
export const COMPONENTS = {
  Actions: {
    button: ['button', 'press', 'joined', 'copy-link'],
    'segmented-control': ['either'],
    menu: ['menu', 'menu-head', 'place-row'],
  },
  Input: {
    field: ['field'],
    checkbox: ['checkbox'],
    'text-box': ['text-box', 'text-tools', 'words-field', 'attached'],
  },
  'Over the page': {
    popover: ['panel', 'glance'],
    popup: ['over-page', 'prompt'],
    toast: ['toast'],
  },
  Values: {
    name: ['record-name', 'face', 'linked-record'],
    status: ['status'],
    progress: ['progress'],
    pill: ['pill'],
    text: ['markdown', 'time', 'web-link'],
  },
  Messages: {
    notice: ['notice'],
    empty: ['says', 'absent'],
    loading: ['loading', 'skeleton'],
  },
  Layout: {
    tabs: ['tabs'],
    heading: ['heading', 'section'],
    row: ['row', 'entry', 'finding', 'fold'],
    card: ['card'],
    table: ['table'],
    'resize-edge': ['edge'],
  },
  Files: {
    thumbnail: ['program', 'thumb', 'website'],
    player: ['play-button', 'time-bar'],
  },
  Activity: {
    event: ['event-line', 'timeline'],
    comment: ['comment', 'comment-words', 'comment-bar', 'reactions'],
  },
} as const;

type Groups = typeof COMPONENTS;
/** The ID of a component. */
export type Component = { [Group in keyof Groups]: keyof Groups[Group] }[keyof Groups];

interface Pattern {
  /** The pieces that only it has. */
  pieces: readonly string[];
  /** The components it is made of. Each of those says that it is used here. */
  of: readonly Component[];
}

export const PATTERNS = {
  page: {
    pieces: ['room', 'middle', 'to-top'],
    of: ['button', 'tabs', 'heading', 'card', 'table', 'empty', 'loading', 'event'],
  },
  toolbar: { pieces: ['chip'], of: ['button', 'segmented-control', 'menu', 'field'] },
  board: { pieces: [], of: ['popup', 'status', 'pill', 'progress', 'heading', 'card'] },
  'list-beside-a-record': { pieces: [], of: ['status', 'heading', 'row', 'resize-edge', 'thumbnail'] },
  details: {
    pieces: ['value', 'named-facts', 'facts'],
    of: [
      'text-box',
      'popover',
      'popup',
      'name',
      'status',
      'progress',
      'pill',
      'text',
      'notice',
      'tabs',
      'heading',
      'row',
      'event',
      'comment',
    ],
  },
  'open-file': {
    pieces: ['fitted', 'spots'],
    of: [
      'button',
      'segmented-control',
      'menu',
      'text-box',
      'popup',
      'pill',
      'text',
      'empty',
      'loading',
      'resize-edge',
      'player',
      'comment',
    ],
  },
  'file-shelf': { pieces: ['shelf'], of: ['popup', 'status', 'empty', 'heading', 'thumbnail', 'player'] },
  questions: { pieces: ['question'], of: ['button', 'text-box', 'name', 'comment'] },
  notifications: { pieces: ['notification'], of: ['button', 'popover', 'toast', 'progress', 'text', 'loading'] },
  'emoji-picker': { pieces: ['emoji-picker'], of: ['menu', 'field', 'popover'] },
} satisfies Readonly<Record<string, Pattern>>;

/** What Styles shows besides the sizes and colors. */
const STYLES = { icons: ['icon'], emoji: ['emoji'] } as const;

/** Each part of any tab with its pieces. */
export const PARTS: ReadonlyMap<string, readonly string[]> = new Map<string, readonly string[]>([
  ...Object.values(COMPONENTS).flatMap((group) => Object.entries<readonly string[]>(group)),
  ...Object.entries(PATTERNS).map(([id, { pieces }]): [string, readonly string[]] => [id, pieces]),
  ...Object.entries<readonly string[]>(STYLES),
]);
