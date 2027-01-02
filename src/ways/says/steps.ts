/** What to know about the steps of a record, to go on with it. */
import { BRIEF, commandFor, Cut, few, LONGER, shortOf } from './cut.ts';
import {
  badLines,
  foundLines,
  judged,
  filesIn,
  resultsOf,
  shortReview,
  type Shown,
  type Step,
  type Workflow,
} from './review.ts';
import { revisionLines } from './revisions.ts';
import { type Known, nameOf, namesOf, usesLines } from './step-names.ts';
import { count, dayOf, decidedBy, inside, type Words } from './words.ts';

/** What every line about them needs to know. */
export interface About {
  readonly id: string;
  readonly workflow: Workflow;
  readonly words: Words;
  /** Only of the one step that somebody asks for. */
  readonly earlierFiles?: Shown['earlierFiles'];
}

/** The files that are others now. `all` is what to type for every one. */
function otherFiles(changed: NonNullable<Step['edited']>['changed'], all: string | undefined): string {
  const names = changed.map(({ path, became }) => (became === 'changed' ? path : `${path} (${became})`));
  if (names.length === 0) return '';
  return `: ${all === undefined ? names.join(', ') : few(names, all)}`;
}

/** The steps it waits for, and what is different since somebody set its status. */
function othersLines(
  { waiting, since, same, edited, wrong, goneEarlier = [] }: Step,
  known: Known,
  all?: string,
): string[] {
  const { files = false, others = [] } = since ?? {};
  const { steps = [], properties = [] } = since ?? same ?? {};
  const isSame = !files && steps.length + properties.length > 0;
  const names = properties.map((id) => known.words.property(id)?.name ?? id);
  return [
    ...(waiting.length > 0 ? [`Waiting for ${namesOf(waiting, known)}`] : []),
    ...(files ? [`Files changed since Done${otherFiles(since?.changed ?? [], all)}`] : []),
    ...(steps.length > 0 ? [`Changed since Done: ${namesOf(steps, known)}`] : []),
    ...(others.length > 0 ? [`Also changed (not covered by validations): ${namesOf(others, known)}`] : []),
    ...(names.length > 0 ? [`Changed since Done: ${names.join(', ')}`] : []),
    ...(isSame ? ['This step’s own files have not changed since it was last Done'] : []),
    ...(edited
      ? [
          `Files changed since In review${otherFiles(edited.changed, all)}. Restore ${edited.changed.length === 1 ? 'it' : 'them'}, or set the stage to In review again`,
        ]
      : []),
    ...(goneEarlier.length > 0
      ? [
          `Earlier files missing on this computer: ${all === undefined ? goneEarlier.join(', ') : few(goneEarlier, all)}`,
        ]
      : []),
    ...(wrong ? [`Set to Done, but that does not count: ${wrong.join('; ')}. It needs a review`] : []),
  ];
}

/** What was found about a step, under a name of its own once that no longer counts. */
const foundIn = ({ since, edited }: Step, lines: readonly string[]): string[] =>
  (since ?? edited) && lines.length > 0 ? ['Before this change', ...lines.flatMap((line) => inside(line))] : [...lines];

/** Whoever made its files, so they can't review them. */
const byMakers = ({ makers }: Step, words: Words) => makers.map((who) => words.who(who)).join(', ');

/** Who has the next move, or that somebody has to be named for it. */
const nextLines = ({ assignee, unnamed }: Step, { words }: About): string[] => [
  ...(assignee ? [`Assigned to ${words.who(assignee)}`] : []),
  ...(unnamed === undefined ? [] : [unnamed]),
];

function filesOf(step: Step, about: About): string[] {
  const { revision, files, supporting } = step;
  if (revision === undefined) return [];
  const names = [...files, ...supporting].map(({ path }) => path);
  return [`${shortOf(revision)} by ${byMakers(step, about.words)}: ${few(names, commandFor(about, step))}`];
}

/** Where a step stands that somebody can do something on, with only the beginning of what is long. */
function openStep(step: Step, about: About): string[] {
  const { workflowProgress, revision, review, earlier, needs, note } = step;
  const { workflow, words } = about;
  const [last] = review ? [] : earlier;
  const cut = new Cut(commandFor(about, step));
  const results = resultsOf(step);
  const left = [
    ...results.filter(({ outcome }) => review !== undefined || outcome === 'pass'),
    ...((step.since ?? step.edited ?? last)?.results ?? step.seen ?? []),
  ];
  const own = [
    ...nextLines(step, about),
    ...filesOf(step, about),
    ...(note === undefined ? [] : [`Note: ${cut.start(note, BRIEF)}`]),
    ...othersLines(step, about, commandFor(about, step)),
    // A review says what its reviewer made of them
    ...(review ? [] : badLines(results, words, (finding) => cut.start(finding, BRIEF))),
    ...foundIn(step, review ? shortReview(review, words, revision, cut, LONGER) : []),
    ...needs,
    ...(last
      ? ['Last review', ...shortReview(last.review, words, revision, cut, LONGER).flatMap((line) => inside(line))]
      : []),
    ...cut.rest(left.length > 0 ? [count(left.length, 'result')] : []),
  ];
  return [
    `${nameOf(step, workflow, words)}: ${words.workflowProgress(workflowProgress)}`,
    ...own.flatMap((line) => inside(line)),
  ];
}

/** The last review of files that it no longer has. What passed is only counted, unless nothing could open it. */
function lastLines({ review, results }: Step['earlier'][number], step: Step, about: About): string[] {
  const { words } = about;
  const { revision } = review;
  if (revision === undefined) return judged({ review, results }, words);
  const passed = results.filter(({ outcome }) => outcome === 'pass').length;
  const open = commandFor(about, step, shortOf(revision));
  return [
    ...judged({ review, results: results.filter(({ outcome }) => outcome !== 'pass') }, words, step.revision),
    ...(passed > 0 ? [`${count(passed, 'result')} passed (${open})`] : []),
  ];
}

/** Everything about a step as it is now, with its last review. Every revision before that is one line. */
function wholeStep(step: Step, about: About): string[] {
  const { workflowProgress, revision, files, supporting, note, needs, review, earlier } = step;
  const { workflow, words } = about;
  const results = resultsOf(step);
  const before = (step.since ?? step.edited)?.results ?? step.seen ?? [];
  const [last] = review ? [] : earlier;
  const own = [
    ...nextLines(step, about),
    ...(revision === undefined ? [] : [`Revision ${shortOf(revision)} by ${byMakers(step, words)}`]),
    ...othersLines(step, about),
    ...filesIn({ files, supporting }),
    ...(note === undefined ? [] : [`Note: ${note}`]),
    ...needs,
    ...(results.length > 0 ? ['Results', ...foundLines(results, words).flatMap((line) => inside(line))] : []),
    ...foundIn(step, review ? judged({ review, results: before }, words, revision) : foundLines(before, words)),
    ...(last ? ['Last review', ...lastLines(last, step, about).flatMap((line) => inside(line))] : []),
    ...revisionLines(step, about, last),
  ];
  return [
    `${nameOf(step, workflow, words)}: ${words.workflowProgress(workflowProgress)}`,
    ...own.flatMap((line) => inside(line)),
  ];
}

/** The files of a done step and its last approval, since that can hold a note for whoever goes on, and how much more there is. */
function doneLines(step: Step, about: About, most: number): string[] {
  const { review, earlier } = step;
  const all = [...(review ? [{ review, results: resultsOf(step) }] : []), ...earlier];
  const [last, ...others] = all.filter((one) => one.review.status === 'done');
  const cut = new Cut(commandFor(about, step));
  const { length } = last?.results ?? [];
  return [
    ...filesOf(step, about),
    ...(last ? shortReview(last.review, about.words, step.revision, cut, most) : []),
    ...cut.rest([
      ...(length > 0 ? [count(length, 'result')] : []),
      ...(others.length > 0 ? [count(others.length, 'earlier review')] : []),
    ]),
  ];
}

/** The done steps that matter to these, each once, however many it matters to. */
function stepsBefore(open: readonly Step[], about: About, most: number): string[] {
  const { workflow, words } = about;
  const lines = workflow.steps.flatMap((step) => {
    const next = open.filter(({ before }) => before.includes(step.id)).map((one) => nameOf(one, workflow, words));
    if (next.length === 0) return [];
    const said = doneLines(step, about, most).flatMap((line) => inside(line));
    return [`${nameOf(step, workflow, words)} (before ${next.join('; ')})`, ...said].flatMap((line) => inside(line));
  });
  return lines.length > 0 ? ['Previous completed steps', ...lines] : [];
}

/** Those it can't be in review without, once for all of its stages. */
function toChoose(id: string, { stages }: Workflow, words: Words): string[] {
  const all = new Map(stages.flatMap(({ unchosen = [] }) => unchosen).map((one) => [one.property, one.choices]));
  return Array.from(all, ([property, choices]) => {
    const names = choices.map((choice) => words.choice(property, choice)).join(', ');
    return `Choose ${words.property(property)?.name ?? property}: glopper set ${id} --${words.option(property)} VALUE (${names})`;
  });
}

/** What the stages of these steps are for, and when they are done. */
function goalLines(steps: readonly Step[], { id: record, workflow: { stages }, words }: About): string[] {
  const linesOf = ({ id, goal, done, takes, unreviewed }: Workflow['stages'][number]) => {
    if (goal === undefined || done === undefined) return [];
    const how = `Needs no review. When it is done: glopper move ${record} done --stage ${String(id)}`;
    const more = [
      `Done when: ${done}`,
      ...(takes === undefined ? [] : [`Takes: ${takes}`]),
      ...(unreviewed === true ? [how] : []),
    ];
    return inside(`${words.choice('stage', id)}: ${goal}`).concat(more.flatMap((line) => inside(line, 2)));
  };
  const lines = stages.filter(({ id }) => steps.some(({ stage }) => stage === id)).flatMap(linesOf);
  return lines.length > 0 ? ['Stages', ...lines] : [];
}

const idsIn = (all: readonly { readonly id: string }[] = []) => all.map(({ id }) => id);

/** Only the names, and what to type to read about one. */
const named = (name: string, all: readonly string[], how: string): string[] =>
  all.length > 0 ? [`${name} (details: ${how}): ${all.join(', ')}`] : [];

/** What to work and to check with, once for all steps that something can be done on. */
function helpLines(steps: readonly Step[], isBrief: boolean): string[] {
  const tools = new Map(steps.flatMap((step) => step.tools).map((tool) => [tool.id, tool]));
  const validations = new Map(steps.flatMap((step) => step.validations).map((one) => [one.id, one]));
  const [needed, others] = [true, false].map((is) => [...validations.values()].filter((one) => one.required === is));
  if (isBrief) {
    return [
      ...named('Tools', [...tools.keys()], 'glopper tools NAME'),
      ...named('Validations', idsIn(needed), 'glopper validation NAME'),
      ...named('Optional validations', idsIn(others), 'glopper validation NAME'),
    ];
  }
  const cut = new Cut('glopper tools NAME');
  const uses = Array.from(tools.values(), ({ id, use }) => `  ${id}: ${cut.start(use, BRIEF)}`);
  return [
    ...(uses.length > 0 ? ['Tools', ...uses, ...cut.rest().map((line) => `  ${line}`)] : []),
    ...(needed && needed.length > 0
      ? [
          'Validations',
          ...needed.map(
            (one) => `  ${one.id}, ${decidedBy(one)}${one.evidence ? ', with evidence' : ''}: ${one.proves}`,
          ),
        ]
      : []),
    ...(others && others.length > 0 ? [`Optional validations: ${others.map(({ id }) => id).join(', ')}`] : []),
  ];
}

/** Where one step stands, with what it needs next. */
export const stepLines = (id: string, step: Step, workflow: Workflow, words: Words): string[] => [
  `${nameOf(step, workflow, words)}: ${words.workflowProgress(step.workflowProgress)}`,
  ...othersLines(step, { workflow, words }, commandFor({ id }, step)).flatMap((line) => inside(line)),
  ...[...step.needs, ...(step.unnamed === undefined ? [] : [step.unnamed])].flatMap((line) => inside(line)),
  ...toChoose(id, workflow, words),
];

/** `asked` is the only step that somebody wants to know about, if there is one. */
export function workflowBlocks(about: About, asked: string | undefined): string[][] {
  const { id, workflow, words } = about;
  const { canceled, steps } = workflow;
  if (canceled && asked === undefined) {
    const { who, at, why } = canceled;
    return [[`Canceled by ${words.who(who)}, ${dayOf(at)}: ${why}`, `Resume with: glopper resume ${id}`]];
  }
  const shown = steps.filter((step) => (asked === undefined ? step.open : step.id === asked));
  const others = Object.entries(
    Object.groupBy(
      steps.filter((step) => asked === undefined && !step.open),
      ({ workflowProgress }) => words.workflowProgress(workflowProgress),
    ),
  ).map(([name, all = []]) => `${name}: ${all.map((step) => nameOf(step, workflow, words)).join('; ')}`);
  const lines = shown.flatMap((step) => (asked === undefined ? openStep(step, about) : wholeStep(step, about)));
  return [
    usesLines(steps, asked, about),
    [...lines, ...others],
    stepsBefore(shown, about, asked === undefined ? BRIEF : LONGER),
    toChoose(id, workflow, words),
    goalLines(shown, about),
    helpLines(shown, asked === undefined),
  ];
}
