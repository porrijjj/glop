/** What to know about the steps of a record, to go on with it. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import { commandFor, few, FEW, shortOf } from './cut.ts';
import { resultLine } from './event.ts';
import { count, dayOf, decidedBy, fileIn, inside, type Words } from './words.ts';

type Shown = Given<(typeof calls.show)['gives']>;
type Workflow = NonNullable<Shown['workflow']>;
type Step = Workflow['steps'][number];
type Review = NonNullable<Step['review']>;
type Result = Step['validations'][number]['results'][number];

/** What every line about them needs to know. `isFresh` leaves out what others think. */
export interface About {
  readonly id: string;
  readonly workflow: Workflow;
  readonly words: Words;
  readonly isFresh: boolean;
  /** Only of the one step that somebody asks for. */
  readonly handIns?: Shown['handIns'];
}

/** Its stage, after the part it belongs to if it has one. */
export const nameOf = ({ stage, part }: Step, { parts }: Workflow, words: Words): string =>
  [parts.find(({ id }) => id === part)?.name ?? part ?? [], words.choice('stage', stage)].flat().join(', ');

type Known = Pick<About, 'workflow' | 'words'>;

const namesOf = (ids: readonly string[], { workflow, words }: Known) =>
  ids
    .map((id) => {
      const step = workflow.steps.find((one) => one.id === id);
      return step ? nameOf(step, workflow, words) : id;
    })
    .join('; ');

const isChanged = ({ newer, replanned }: Step) => newer.length > 0 || replanned;

/** The steps it waits for, and what changed since somebody last said something about it. */
function othersLines({ id, waiting, newer, replanned, sinceMove }: Step, known: Known): string[] {
  const then = sinceMove === true ? 'this step was moved to Done' : 'the last report';
  const isOwn = newer.includes(id);
  return [
    ...(waiting.length > 0 ? [`Waiting for ${namesOf(waiting, known)}`] : []),
    ...(isOwn ? [`Files changed after ${then}`] : []),
    ...(newer.length > 0 && !isOwn ? [`Changed after ${then}: ${namesOf(newer, known)}`] : []),
    ...(replanned ? [`The plan changed after ${then}`] : []),
  ];
}

/** What was found about a step, under a name of its own once that no longer counts. */
const foundIn = (step: Step, lines: readonly string[]): string[] =>
  isChanged(step) && lines.length > 0 ? ['Before this change', ...lines.flatMap((line) => inside(line))] : [...lines];

/** `above` is the revision that already stands there, so a review says its own only when that is another one. */
function reviewLines({ revision, who, at, verdict, finding }: Review, words: Words, above: string | undefined) {
  const about = revision === undefined || revision === above ? '' : ` of revision ${shortOf(revision)}`;
  return `Review${about} by ${words.who(who)}, ${dayOf(at)}, ${verdict}: ${finding}`.split('\n');
}

const resultsOf = ({ validations }: Step) => validations.flatMap(({ results }) => results);
const badLines = (results: readonly Result[], words: Words) =>
  results.filter(({ outcome }) => outcome !== 'pass').map((one) => resultLine(one, words));

function handedIn(step: Step, about: About): string[] {
  const { revision, maker, files, attachments } = step;
  const { words } = about;
  if (revision === undefined) return maker ? [`Assigned to ${words.who(maker)}`] : [];
  const names = [...files, ...attachments].map(({ path }) => path);
  return [`${shortOf(revision)} by ${words.who(maker)}: ${few(names, commandFor(about, step))}`];
}

function openStep(step: Step, about: About): string[] {
  const { workflowProgress, revision, review, earlier, live, needs, note } = step;
  const { workflow, words } = about;
  const [last] = review ? [] : earlier;
  const paths = live.map(({ path }) => path);
  const own = [
    ...handedIn(step, about),
    ...(live.length > 0 ? [`Live files: ${few(paths, commandFor(about, step))}`] : []),
    ...(note === undefined ? [] : [`Note: ${note}`]),
    ...othersLines(step, about),
    ...foundIn(step, [...(review ? reviewLines(review, words, revision) : []), ...badLines(resultsOf(step), words)]),
    ...needs,
    ...(last
      ? ['From previous hand-in', ...reviewLines(last.review, words, revision), ...badLines(last.results, words)]
      : []),
  ];
  return [
    `${nameOf(step, workflow, words)}: ${words.workflowProgress(workflowProgress)}`,
    ...own.flatMap((line) => inside(line)),
  ];
}

const listOf = (name: string, files: readonly Parameters<typeof fileIn>[0][]) =>
  files.length > 0 ? [name, ...files.map((file) => `  ${fileIn(file)}`)] : [];
const evidenceLine = (files: Review['evidence']) =>
  files.length > 0 ? [`Evidence: ${files.map(fileIn).join(', ')}`] : [];
const foundLines = (results: readonly Result[], words: Words) =>
  results.flatMap((one) => [...resultLine(one, words).split('\n'), ...evidenceLine(one.evidence)]);

const judged = ({ review, results }: Step['earlier'][number], words: Words, above?: string) =>
  reviewLines(review, words, above).concat(
    [evidenceLine(review.evidence), foundLines(results, words)].flat().map((line) => `  ${line}`),
  );

/** The files of each earlier hand-in, and what was said about them. */
function handInLines({ earlier }: Step, { handIns = [], words }: About): string[] {
  const all = handIns.flatMap(({ id, at, who, revision, note, files, attachments }) => [
    `${revision === undefined ? 'Handed in' : `Revision ${shortOf(revision)}`} by ${words.who(who)}, ${dayOf(at)}`,
    ...[
      listOf('Files', files),
      listOf('Attachments', attachments),
      note === undefined ? [] : [`Note: ${note}`],
      earlier.filter(({ handIn }) => handIn === id).flatMap((one) => judged(one, words, revision)),
    ].flatMap((lines) => lines.map((line) => `  ${line}`)),
  ]);
  const lost = earlier.filter(({ handIn }) => handIn === undefined).flatMap((one) => judged(one, words));
  return [
    ...(all.length > 0 ? ['Previous hand-ins', ...all.map((line) => `  ${line}`)] : []),
    ...(lost.length > 0 ? ['Reviews and results for missing hand-ins', ...lost.map((line) => `  ${line}`)] : []),
  ];
}

/** All there is to know about one step. */
function wholeStep(step: Step, about: About): string[] {
  const { workflowProgress, revision, maker, files, attachments, live, note, needs, review, earlier } = step;
  const { workflow, words, handIns = [] } = about;
  const [results, by] = [resultsOf(step), words.who(maker)];
  const same = earlier.filter(({ handIn }) => handIn !== undefined && !handIns.some(({ id }) => id === handIn));
  const own = [
    ...(revision === undefined ? [] : [`Revision ${shortOf(revision)} by ${by}`]),
    ...(revision === undefined && maker ? [`Assigned to ${by}`] : []),
    ...othersLines(step, about),
    ...listOf('Files', files),
    ...listOf('Attachments', attachments),
    ...listOf('Live files', live),
    ...(note === undefined ? [] : [`Note: ${note}`]),
    ...needs,
    ...foundIn(step, [
      ...(results.length > 0 ? ['Results', ...foundLines(results, words).map((line) => `  ${line}`)] : []),
      ...(review ? judged({ review, results: [] }, words, revision) : []),
    ]),
    ...(same.length > 0 ? ['Previous reviews of this revision'] : []),
    ...same.flatMap((one) => judged(one, words, revision)).map((line) => `  ${line}`),
    ...handInLines(step, about),
  ];
  return [
    `${nameOf(step, workflow, words)}: ${words.workflowProgress(workflowProgress)}`,
    ...own.flatMap((line) => inside(line)),
  ];
}

/** All approvals of a step with what was found then, since any of it can hold a note for whoever goes on. */
function approvalLines(step: Step, about: About, isCut: boolean): string[] {
  const { review, earlier } = step;
  const all = [...(review ? [{ review, results: resultsOf(step) }] : []), ...earlier];
  const approvals = all.filter((one) => one.review.verdict === 'approved');
  const [last] = approvals;
  if (!isCut || !last)
    return approvals.flatMap((one) => [
      ...reviewLines(one.review, about.words, step.revision),
      ...one.results.flatMap((result) => inside(resultLine(result, about.words))),
    ]);
  const more = [
    ...(last.results.length > 0 ? [count(last.results.length, 'result')] : []),
    ...(approvals.length > 1 ? [count(approvals.length - 1, 'earlier approval')] : []),
  ];
  return [
    ...reviewLines(last.review, about.words, step.revision),
    ...(more.length > 0 ? [`${more.join(' and ')}: ${commandFor(about, step)}`] : []),
  ];
}

/** The approved steps that matter to these, each once, however many it matters to. */
function stepsBefore(open: readonly Step[], about: About): string[] {
  const { workflow, words, isFresh } = about;
  const all = workflow.steps.flatMap((step) => {
    const next = open.filter(({ before }) => before.includes(step.id)).map((one) => nameOf(one, workflow, words));
    return next.length > 0 ? [{ step, next }] : [];
  });
  const lines = all.flatMap(({ step, next }) => {
    const said = isFresh ? [] : approvalLines(step, about, all.length > FEW);
    return [`${nameOf(step, workflow, words)} (before ${next.join('; ')})`]
      .concat(
        handedIn(step, about)
          .concat(said)
          .flatMap((line) => inside(line)),
      )
      .flatMap((line) => inside(line));
  });
  return lines.length > 0 ? ['Previous completed steps', ...lines] : [];
}

/** Those it can't be approved without, once for all of its stages. */
function toChoose(id: string, { stages }: Workflow, words: Words): string[] {
  const all = new Map(stages.flatMap(({ unchosen = [] }) => unchosen).map((one) => [one.property, one.choices]));
  return Array.from(all, ([property, choices]) => {
    const names = choices.map((choice) => words.choice(property, choice)).join(', ');
    return `Choose ${words.property(property)?.name ?? property}: glopper set ${id} --${property} VALUE (${names})`;
  });
}

/** What the stages of these steps are for, and when they are done. */
function goalLines(steps: readonly Step[], { id: record, workflow: { stages }, words }: About): string[] {
  const linesOf = ({ id, goal, done, byHand }: Workflow['stages'][number]) => {
    if (goal === undefined || done === undefined) return [];
    const how = `No approval needed. Move it with: glopper move ${record} STATUS --stage ${String(id)}`;
    const more = [`Done when: ${done}`, ...(byHand === true ? [how] : [])];
    return inside(`${words.choice('stage', id)}: ${goal}`).concat(more.flatMap((line) => inside(line, 2)));
  };
  const lines = stages.filter(({ id }) => steps.some(({ stage }) => stage === id)).flatMap(linesOf);
  return lines.length > 0 ? ['Stages', ...lines] : [];
}

/** What to work and to check with, once for all steps that something can be done on. */
function helpLines(steps: readonly Step[]): string[] {
  const tools = new Map(steps.flatMap((step) => step.tools).map((tool) => [tool.id, tool]));
  const validations = new Map(steps.flatMap((step) => step.validations).map((one) => [one.id, one]));
  const [needed, others] = [true, false].map((is) => [...validations.values()].filter((one) => one.required === is));
  return [
    ...(tools.size > 0 ? ['Tools', ...Array.from(tools.values(), ({ id, use }) => `  ${id}: ${use}`)] : []),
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
  ...othersLines(step, { workflow, words }).flatMap((line) => inside(line)),
  ...step.needs.flatMap((line) => inside(line)),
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
    [...lines, ...others],
    stepsBefore(shown, about),
    toChoose(id, workflow, words),
    goalLines(shown, about),
    helpLines(shown),
  ];
}
