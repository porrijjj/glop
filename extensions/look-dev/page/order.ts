/**
 * What stands where in Look dev: the sections of each tab, and the pieces that each of them explains. A section is the
 * file with its name in the folder of its tab. A piece stands in exactly one, and a test says when one is missing.
 *
 * A new piece goes to the first of these that is true:
 *
 * 1. It is only a size or a color. It is in Styles by itself, which reads the stylesheet.
 * 2. It works without a record and without a file: Basics.
 * 3. It shows a file: Media. When only one type of file has it, with that type.
 * 4. It shows a single record: Records.
 * 5. It is about several records: Views.
 *
 * What goes wrong or isn't there comes last in each tab.
 */
type Sections = Readonly<Record<string, readonly string[]>>;

export const BASICS: Sections = {
  icons: ['icon'],
  status: ['status', 'progress'],
  values: ['pill', 'value', 'time', 'web-link', 'named-facts'],
  text: ['markdown', 'linked-record'],
  buttons: ['button', 'press', 'joined', 'either', 'copy-link', 'place-row'],
  fields: ['text-box', 'attached', 'text-tools', 'words-field', 'field', 'search'],
  entries: ['entry'],
  skeletons: ['skeleton', 'entry-coming'],
  overlays: ['menu', 'menu-head', 'panel', 'emoji', 'emoji-picker', 'fold', 'edge', 'to-top'],
  prompts: ['prompt', 'over-page'],
  messages: ['notice', 'toast', 'notification', 'turning', 'says', 'middle'],
};

export const MEDIA: Sections = {
  types: ['thumb'],
  'open-file': ['fitted', 'spots', 'play-button', 'time-bar'],
  'several-files': ['shelf'],
  loading: ['loading', 'coming'],
  'web-links': ['website'],
  unavailable: ['absent'],
};

export const RECORDS: Sections = {
  'one-record': ['record-name', 'glance', 'card', 'facts', 'row', 'table'],
  types: ['face'],
  'open-record': ['section'],
  activity: [
    'timeline',
    'event-line',
    'comment',
    'comment-words',
    'comment-bar',
    'reactions',
    'names',
    'question',
    'finding',
  ],
  problems: [],
};

export const VIEWS: Sections = {
  layouts: [],
  toolbar: ['chip'],
  groups: ['heading'],
  'page-layout': ['tabs', 'room'],
  empty: [],
};
