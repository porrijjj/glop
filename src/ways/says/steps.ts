/** What to know about the steps of a record, to go on with it. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import { commandFor, few, FEW, shortOf } from './cut.ts';
import { overriddenLines, resultLine } from './event.ts';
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
  readonly earlierFiles?: Shown['earlierFiles'];
}

/** Its stage, after the part it belongs to if it has one. */
export const nameOf = ({ stage, part }: Step, { parts }: Workflow, words: Words): string =>
  [parts.find(({ id }) => id === part)?.name ?? part ?? [], words.choice('stage', stage)].flat().join(', ');

type Known = Pick<About, 'workflow' | 'words'>;

const namesOf = (ids: readonly string[], { workflow, words }: Known) =>
  ids
    .map((id) => {
      const step = workflow.steps.find((one) => one.id === id);
      if (step) return nameOf(step, workflow, words);
      if (id === workflow.buildsOn?.step) return workflow.buildsOn.name;
      return id.includes('.') ? 'a removed part' : 'a removed stage';
    })
    .join('; ');

/** The steps it waits for, and what is different since somebody set its status. */
function othersLines({ waiting, since, same, edited, wrong }: Step, known: Known): string[] {
  const { files = false, others = [] } = since ?? {};
  const { steps = [], properties = [] } = since ?? same ?? {};
  const isSame = !files && steps.length + properties.length > 0;
  const names = properties.map((id) => known.words.property(id)?.name ?? id);
  return [
    ...(waiting.length > 0 ? [`Waiting for ${namesOf(waiting, known)}`] : []),
    ...(files ? ['Files changed since Done'] : []),
    ...(steps.length > 0 ? [`Changed since Done: ${namesOf(steps, known)}`] : []),
    ...(others.length > 0 ? [`Also changed (not covered by validations): ${namesOf(others, known)}`] : []),
    ...(names.length > 0 ? [`Changed since Done: ${names.join(', ')}`] : []),
    ...(isSame ? ['This step’s own files have not changed since it was last Done'] : []),
    ...(edited ? ['Files changed since it was set to In review. Restore them, or set it to In review again'] : []),
    ...(wrong ? [`Set to Done, but that does not count: ${wrong.join('; ')}. It needs a review`] : []),
  ];
}

/** What was found about a step, under a name of its own once that no longer counts. */
const foundIn = ({ since, edited }: Step, lines: readonly string[]): string[] =>
  (since ?? edited) && lines.length > 0 ? ['Before this change', ...lines.flatMap((line) => inside(line))] : [...lines];

/** `above` is the revision that already stands there, so a review says its own only when that is another one. */
function reviewLines(review: Review, words: Words, above: string | undefined) {
  const { revision, who, at, status, note } = review;
  const about = revision === undefined || revision === above ? '' : ` of revision ${shortOf(revision)}`;
  const says = `Review${about} by ${words.who(who)}, ${dayOf(at)}, ${words.workflowProgress(status)}`;
  return [...(note === undefined ? says : `${says}: ${note}`).split('\n'), ...overriddenLines(review)];
}

const resultsOf = ({ validations }: Step) => validations.flatMap(({ results }) => results);
const badLines = (results: readonly Result[], words: Words) =>
  results.filter(({ outcome }) => outcome !== 'pass').map((one) => resultLine(one, words));

/** Whoever made its files, so they can't review them. */
const byMakers = ({ makers }: Step, words: Words) => makers.map((who) => words.who(who)).join(', ');

/** Who has the next move, or that somebody has to be named for it. */
const nextLines = ({ assignee, unnamed }: Step, { words, isFresh }: About): string[] => [
  ...(assignee ? [`Assigned to ${words.who(assignee)}`] : []),
  ...(unnamed === undefined || isFresh ? [] : [unnamed]),
];

function filesOf(step: Step, about: About): string[] {
  const { revision, files, supporting } = step;
  if (revision === undefined) return [];
  const names = [...files, ...supporting].map(({ path }) => path);
  return [`${shortOf(revision)} by ${byMakers(step, about.words)}: ${few(names, commandFor(about, step))}`];
}

function openStep(step: Step, about: About): string[] {
  const { workflowProgress, revision, review, earlier, needs, note } = step;
  const { workflow, words } = about;
  const [last] = review ? [] : earlier;
  const own = [
    ...nextLines(step, about),
    ...filesOf(step, about),
    ...(note === undefined ? [] : [`Note: ${note}`]),
    ...othersLines(step, about),
    ...badLines(resultsOf(step), words),
    ...foundIn(step, [
      ...badLines((step.since ?? step.edited)?.results ?? [], words),
      ...(review ? reviewLines(review, words, revision) : []),
    ]),
    ...needs,
    ...(last
      ? [
          'Last review',
          ...[...reviewLines(last.review, words, revision), ...badLines(last.results, words)].map(
            (line) => `  ${line}`,
          ),
        ]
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

/** The files it had before, and what was said about them. */
function earlierLines({ earlier, revision: now }: Step, { earlierFiles = [], words }: About): string[] {
  const all = earlierFiles.flatMap(({ at, who, revision, note, files, supporting }) => [
    `${revision === undefined ? 'Files' : `Revision ${shortOf(revision)}`}${who ? ` by ${words.who(who)}` : ''}, ${dayOf(at)}`,
    ...[
      listOf('Files', files),
      listOf('Supporting files', supporting),
      note === undefined ? [] : [`Note: ${note}`],
      earlier.filter(({ review }) => review.revision === revision).flatMap((one) => judged(one, words, revision)),
    ].flatMap((lines) => lines.map((line) => `  ${line}`)),
  ]);
  const known = new Set([...earlierFiles.map(({ revision }) => revision), now]);
  const others = earlier.filter(({ review }) => !known.has(review.revision)).flatMap((one) => judged(one, words));
  return [
    ...(all.length > 0 ? ['Previous files', ...all.map((line) => `  ${line}`)] : []),
    ...(others.length > 0 ? ['Other previous reviews', ...others.map((line) => `  ${line}`)] : []),
  ];
}

/** All there is to know about one step. */
function wholeStep(step: Step, about: About): string[] {
  const { workflowProgress, revision, files, supporting, note, needs, review, earlier } = step;
  const { workflow, words } = about;
  const results = resultsOf(step);
  const same = earlier.filter((one) => revision !== undefined && one.review.revision === revision);
  const own = [
    ...nextLines(step, about),
    ...(revision === undefined ? [] : [`Revision ${shortOf(revision)} by ${byMakers(step, words)}`]),
    ...othersLines(step, about),
    ...listOf('Files', files),
    ...listOf('Supporting files', supporting),
    ...(note === undefined ? [] : [`Note: ${note}`]),
    ...needs,
    ...(results.length > 0 ? ['Results', ...foundLines(results, words).map((line) => `  ${line}`)] : []),
    ...foundIn(
      step,
      review ? judged({ review, results: (step.since ?? step.edited)?.results ?? [] }, words, revision) : [],
    ),
    ...(same.length > 0 ? ['Previous reviews of this revision'] : []),
    ...same.flatMap((one) => judged(one, words, revision)).map((line) => `  ${line}`),
    ...earlierLines(step, about),
  ];
  return [
    `${nameOf(step, workflow, words)}: ${words.workflowProgress(workflowProgress)}`,
    ...own.flatMap((line) => inside(line)),
  ];
}

/** All reviews that finished a step with what was found then, since any of it can hold a note for whoever goes on. */
function approvalLines(step: Step, about: About, isCut: boolean): string[] {
  const { review, earlier } = step;
  const all = [...(review ? [{ review, results: resultsOf(step) }] : []), ...earlier];
  const approvals = all.filter((one) => one.review.status === 'done');
  const [last] = approvals;
  if (!isCut || !last)
    return approvals.flatMap((one) => [
      ...reviewLines(one.review, about.words, step.revision),
      ...one.results.flatMap((result) => inside(resultLine(result, about.words))),
    ]);
  const more = [
    ...(last.results.length > 0 ? [count(last.results.length, 'result')] : []),
    ...(approvals.length > 1 ? [count(approvals.length - 1, 'earlier review')] : []),
  ];
  return [
    ...reviewLines(last.review, about.words, step.revision),
    ...(more.length > 0 ? [`${more.join(' and ')}: ${commandFor(about, step)}`] : []),
  ];
}

/** The done steps that matter to these, each once, however many it matters to. */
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
        filesOf(step, about)
          .concat(said)
          .flatMap((line) => inside(line)),
      )
      .flatMap((line) => inside(line));
  });
  return lines.length > 0 ? ['Previous completed steps', ...lines] : [];
}

/** Those it can't be in review without, once for all of its stages. */
function toChoose(id: string, { stages }: Workflow, words: Words): string[] {
  const all = new Map(stages.flatMap(({ unchosen = [] }) => unchosen).map((one) => [one.property, one.choices]));
  return Array.from(all, ([property, choices]) => {
    const names = choices.map((choice) => words.choice(property, choice)).join(', ');
    return `Choose ${words.property(property)?.name ?? property}: glopper set ${id} --${property} VALUE (${names})`;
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
  ...[...step.needs, ...(step.unnamed === undefined ? [] : [step.unnamed])].flatMap((line) => inside(line)),
  ...toChoose(id, workflow, words),
];

/** `asked` is the only step that somebody wants to know about, if there is one. */
export function workflowBlocks(about: About, asked: string | undefined): string[][] {
  const { id, workflow, words } = about;
  const { canceled, steps, buildsOn } = workflow;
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
  const below = buildsOn ? [`Built on ${buildsOn.name}: glopper show ${buildsOn.record}`] : [];
  return [
    below,
    [...lines, ...others],
    stepsBefore(shown, about),
    toChoose(id, workflow, words),
    goalLines(shown, about),
    helpLines(shown),
  ];
}
