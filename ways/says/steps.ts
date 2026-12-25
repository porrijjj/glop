/** What to know about the steps of an asset, to go on with it. */
import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import { resultLine } from './event.ts';
import { dayOf, inside, type Words } from './words.ts';

type Shown = Given<(typeof calls.show)['gives']>;
type Asset = NonNullable<Shown['asset']>;
type Step = Asset['steps'][number];
type Review = NonNullable<Step['review']>;

/** A few letters are enough to tell what was handed in from anything else. */
const SHORT = 8;
export const shortOf = (revision: string): string => revision.slice(0, SHORT);
/** Files in a line. */
const FEW = 6;

/** The first ones, and how many more there are. */
export function few(names: readonly string[]): string {
  const more = names.length - FEW;
  return [...names.slice(0, FEW), ...(more > 0 ? [`and ${more} more`] : [])].join(', ');
}

/** Its stage, after the part it belongs to if it has one. */
export const nameOf = ({ stage, part }: Step, { parts }: Asset, words: Words) =>
  [parts.find(({ id }) => id === part)?.name ?? part ?? [], words.choice('stage', stage)].flat().join(', ');

const reviewLines = ({ who, at, verdict, finding }: Review, words: Words) =>
  `Review by ${words.who(who)}, ${dayOf(at)}, ${verdict}: ${finding}`.split('\n');

const badLines = (results: Step['validations'][number]['results']) =>
  results.filter(({ outcome }) => outcome !== 'pass').map(resultLine);

function handedIn({ revision, maker, files, attachments }: Step, words: Words): string[] {
  if (revision === undefined) return maker ? [`${words.who(maker)} works on it`] : [];
  const names = [...files, ...attachments].map(({ path }) => path);
  return [`${shortOf(revision)} by ${words.who(maker)}: ${few(names)}`];
}

function openStep(step: Step, asset: Asset, words: Words): string[] {
  const { workflow, review, earlier, live, needs, note, validations } = step;
  const own = [
    ...handedIn(step, words),
    ...(live.length > 0 ? [`Live files: ${few(live.map(({ path }) => path))}`] : []),
    ...(note === undefined ? [] : [`Note: ${note}`]),
    ...(review ? reviewLines(review, words) : []),
    ...badLines(validations.flatMap(({ results }) => results)),
    ...needs,
    ...(earlier ? ['About earlier files', ...reviewLines(earlier.review, words), ...badLines(earlier.results)] : []),
  ];
  return [`${nameOf(step, asset, words)}: ${words.workflow(workflow)}`, ...own.flatMap((line) => inside(line))];
}

/** What the approvals right before these steps said, since they can hold notes for whoever goes on. Each once, however many steps come after it. */
function approvalsBefore(open: readonly Step[], asset: Asset, words: Words): string[] {
  const lines = asset.steps.flatMap((step) => {
    const next = open
      .filter(({ before }) => before.includes(step.id))
      .map((one) => (one.part === step.part ? words.choice('stage', one.stage) : nameOf(one, asset, words)));
    if (next.length === 0 || step.workflow !== 'done' || !step.review) return [];
    return [
      ...inside(`${nameOf(step, asset, words)} (before ${next.join('; ')})`),
      ...reviewLines(step.review, words).flatMap((line) => inside(line, 2)),
    ];
  });
  return lines.length > 0 ? ['Approvals of the steps before', ...lines] : [];
}

/** Those it can't be approved without, once for all of its stages. */
function toChoose(id: string, { stages }: Asset, words: Words): string[] {
  const all = new Map(stages.flatMap(({ unchosen = [] }) => unchosen).map(({ group, tags }) => [group, tags]));
  return Array.from(all, ([group, tags]) => {
    const names = tags.map((tag) => words.choice(group, tag)).join(', ');
    return `Choose a tag for ${words.property(group)?.name ?? group}: glop set ${id} --${group} VALUE (${names})`;
  });
}

/** What the stages of these steps are for, and when they are done. */
function goalLines(steps: readonly Step[], { stages }: Asset, words: Words): string[] {
  const lines = stages
    .filter(({ id }) => steps.some(({ stage }) => stage === id))
    .flatMap(({ id, goal, done }) =>
      goal === undefined || done === undefined
        ? []
        : inside(`${words.choice('stage', id)}: ${goal}`).concat(inside(`Done when: ${done}`, 2)),
    );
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
          ...needed.map(({ id, evidence, proves }) => `  ${id}${evidence ? ', with evidence' : ''}: ${proves}`),
        ]
      : []),
    ...(others && others.length > 0 ? [`Optional validations: ${others.map(({ id }) => id).join(', ')}`] : []),
  ];
}

/** Where one step stands, with what it needs next. */
export const stepLines = (id: string, step: Step, asset: Asset, words: Words): string[] => [
  `${nameOf(step, asset, words)}: ${words.workflow(step.workflow)}`,
  ...step.needs.flatMap((line) => inside(line)),
  ...toChoose(id, asset, words),
];

export function assetBlocks(id: string, asset: Asset, words: Words): string[][] {
  const { canceled, steps } = asset;
  if (canceled) {
    const { who, at, why } = canceled;
    return [[`Canceled by ${words.who(who)}, ${dayOf(at)}: ${why}`, `Go on with it: glop resume ${id}`]];
  }
  const open = steps.filter((step) => step.open);
  const others = Object.entries(
    Object.groupBy(
      steps.filter((step) => !step.open),
      ({ workflow }) => words.workflow(workflow),
    ),
  ).map(([name, all = []]) => `${name}: ${all.map((step) => nameOf(step, asset, words)).join('; ')}`);
  return [
    [...open.flatMap((step) => openStep(step, asset, words)), ...others],
    approvalsBefore(open, asset, words),
    toChoose(id, asset, words),
    goalLines(open, asset, words),
    helpLines(open),
  ];
}
