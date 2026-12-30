import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around, Project } from './around.ts';
import { commentLines, withoutHidden } from './comment.ts';
import { listLines } from './find.ts';
import { lacking } from './project.ts';
import { rowLine } from './row.ts';
import { commandFor } from './cut.ts';
import { workflowBlocks } from './steps.ts';
import { count, inside, Words } from './words.ts';

type Shown = Given<(typeof calls.show)['gives']>;
type Section = Shown['sections'][number];

/** Under each heading of a section. */
const SOME = 10;
/** As many as one question gives. */
const MOST = 200;

/** Everything it says about itself. Its type and status are in the line above, and what a section lists is there. */
const facts = ({ row }: Shown, words: Words, { sections }: Project) =>
  Object.entries(row.properties)
    .filter(([id]) => !sections.some(({ from }) => from === id))
    .map(([id, value]) => `${words.property(id)?.name ?? id}: ${words.value(id, value)}`);

/** The section with what happened to a record and what people wrote. */
const logIn = ({ project }: Around): string => project.sections.find(({ log }) => log === true)?.id ?? '';

async function sectionLines(id: string, { id: section, name, lost = [] }: Section, around: Around): Promise<string[]> {
  const tab = `${id}/${section}`;
  const lines = listLines(await around.find({ tab, take: SOME }), around);
  return [
    `${name} (glopper find --tab ${tab})`,
    ...[...lines, ...lost.map((one) => `${one} is missing`)].flatMap((line) => inside(line)),
  ];
}

/**
 * The open comments, the newest first. Of those about the record itself only the newest, since that says where things are,
 * but each one about a file or with a question, since somebody still has to do something there.
 */
async function openComments(id: string, around: Around, { step, hidden }: Shown): Promise<string[]> {
  const tab = `${id}/${logIn(around)}`;
  const found = await around.find({ tab, filters: { kind: ['comment'] }, take: MOST });
  const all = found.lines.flatMap((line) => ('event' in line ? (line.event.comment ?? []) : []));
  const left = withoutHidden(all, hidden?.comments ?? []);
  const open = left.filter(
    ({ resolved, deleted, file }) => !resolved && !deleted && (step === undefined || !file || file.step === step),
  );
  const newest = open.find(({ file }) => !file);
  const shown = open.filter(
    (one) => one === newest || one.file !== undefined || [one, ...one.replies].some(({ question }) => question),
  );
  const words = new Words(around.project, found.names);
  const others = step === undefined ? found.count - shown.length - (all.length - left.length) : 0;
  return [
    ...(shown.length > 0 ? ['Open comments'] : []),
    ...shown.flatMap((one) => commentLines(one, words)).flatMap((line) => inside(line)),
    ...(others > 0 ? [`${count(others, 'more comment')}: glopper find --tab ${tab} --kind comment`] : []),
  ];
}

const hasComments = ({ row }: Shown, { project }: Around) =>
  project.types.some(({ id, comments }) => comments && id === row.type);

/** What was left out, and what to type to read it after looking. */
function hiddenLine({ note, results, comments }: NonNullable<Shown['hidden']>, command: string): string {
  const all = [
    ...(note ? ["the maker's note"] : []),
    ...(results > 0 ? [count(results, 'result')] : []),
    ...(comments.length > 0 ? [count(comments.length, 'comment')] : []),
  ];
  return `Hidden until you have looked at the files: ${all.join(', ')}. Then run: ${command} --all`;
}

export async function showText(shown: Shown, around: Around): Promise<string[]> {
  const {
    row,
    about,
    instructions,
    path,
    unnamed,
    sections,
    problems,
    files = [],
    workflow,
    step,
    earlierFiles,
    hidden,
    comment,
    names,
  } = shown;
  const words = new Words(around.project, names);
  const { problems: _, ...own } = row;
  if (comment) return [rowLine(own, words), '', ...commentLines(comment, words)];
  const one = workflow?.steps.find(({ id }) => id === step);
  const lists: string[][] = [];
  for (const section of step === undefined ? sections : [])
    if (section.id !== logIn(around)) lists.push(await sectionLines(row.id, section, around));
  const listed = files.map(
    (file) => `  ${file.full ?? file.path}${file.state === undefined ? '' : ` (${file.state})`}`,
  );
  const blocks = [
    lacking(around.project),
    [rowLine(own, words), ...facts(shown, words, around.project), ...(path === undefined ? [] : [`Saved in: ${path}`])],
    unnamed === undefined ? [] : [unnamed],
    problems.map((problem) => `Problem: ${problem}`),
    about?.split('\n') ?? [],
    instructions === undefined ? [] : ['Instructions', ...instructions.split('\n')],
    ...(workflow ? workflowBlocks({ id: row.id, workflow, words, earlierFiles }, step) : []),
    listed.length > 0 ? ['Files', ...listed] : [],
    ...lists,
    hasComments(shown, around) ? await openComments(row.id, around, shown) : [],
    hidden ? [hiddenLine(hidden, one ? commandFor(row, one) : `glopper show ${row.id}`)] : [],
  ];
  // With an empty line between two of them
  const texts = blocks.filter((block) => block.length > 0).map((block) => block.join('\n'));
  return [texts.join('\n\n')];
}
