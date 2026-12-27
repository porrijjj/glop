/**
 * What stands where in Look dev: the sections of each tab, and the pieces that each of them explains. A section is the
 * file with its name in the folder of its tab. A piece stands in exactly one, and a test says when one is missing.
 *
 * A new piece goes to the first of these that is true:
 *
 * 1. It is only a size or a color. It is in Styles by itself, which reads the stylesheet.
 * 2. It works without a record and without a file: Basics.
 * 3. It shows a file: Media. When only one type of file has it, in the section of that type.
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
  text: ['markdown'],
  buttons: ['button', 'joined', 'either'],
  fields: ['text-box', 'search'],
  opening: ['menu', 'panel', 'fold', 'edge'],
  messages: ['notice', 'says', 'middle'],
};

export const MEDIA: Sections = {
  'one-file': ['thumb'],
  'open-file': ['spots'],
  'several-files': ['shelf'],
  loading: ['loading', 'coming'],
  /** One section for each type of file that the extensions of the project bring. */
  types: ['play-button', 'time-bar'],
  'web-links': ['website'],
  missing: ['absent'],
};

export const RECORDS: Sections = {
  'one-record': ['record-name', 'face', 'glance', 'card', 'facts', 'row', 'table'],
  types: [],
  'open-record': ['section'],
  activity: ['timeline', 'event-line', 'comment', 'comment-words', 'finding'],
  problems: [],
};

export const VIEWS: Sections = {
  'a-view': [],
  'each-view': [],
  toolbar: ['chip'],
  groups: ['heading'],
  places: ['tabs', 'room'],
  empty: [],
};
