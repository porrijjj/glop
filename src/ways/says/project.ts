import type { Given, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import { optionFor } from '#calls/option.ts';
import type { Around, Project } from './around.ts';
import { decidedBy, Words } from './words.ts';

type Choices = Given<(typeof calls.choices)['gives']>;

const namesOf = (all: readonly { readonly name: string }[]) => all.map(({ name }) => name).join(', ');

/** For whoever looks at records while some can be missing, or say less than they could. */
export const lacking = ({ shut, extensions }: Project): string[] => [
  ...shut.map((notice) => `Notice: ${notice}`),
  ...extensions
    .filter(({ problems }) => problems.length > 0)
    .map(({ name }) => `Notice: Extension ${name} has problems. Run glopper project for details`),
];

/** An agent works on the computer of somebody else, so it is told who it is instead. */
function whoText({ agent, you }: Project): string[] {
  if (!agent) return you === null ? [] : [`You are ${you.name}`];
  const { name, isInstructed } = agent;
  return [`You are ${name}${isInstructed ? `. Follow your instructions: glopper guide` : ''}`];
}

/** How it is set up, with the names to use in other commands. */
export function projectText(project: Project): string[] {
  const { name, users, pages, properties, extensions, notices, views } = project;
  const hasRecords = ({ first }: { first: string }) => views.find(({ id }) => id === first)?.lines !== 'none';
  const tabs = pages.flatMap((page) =>
    page.tabs.filter(hasRecords).map((tab) => `  ${page.id}/${tab.id}: ${page.name}, ${tab.name}`),
  );
  return [
    name,
    ...whoText(project),
    ...(users.length > 0 ? [`Users: ${namesOf(users)}`] : []),
    ...(extensions.length > 0 ? [`Extensions: ${namesOf(extensions)}`] : []),
    'Tabs (for glopper find --tab)',
    ...tabs,
    'Properties',
    ...properties
      .filter(({ choices }) => choices?.length !== 0)
      .map(
        (one) => `  --${optionFor(one.id, properties)}: ${one.name}${one.choices ? ` (${namesOf(one.choices)})` : ''}`,
      ),
    ...notices.map((notice) => `Notice: ${notice}`),
  ];
}

const NO_USERS =
  'No users in this project yet. Add one first with glopper add user NAME --user-type person, or for an agent with --user-type agent --guides GUIDE';

interface Known extends Pick<Project, 'users'> {
  readonly words: Words;
}

/** The choices of a property, each with when to choose it if somebody has written that down. */
function choiceLines(id: string, { choices: all, more: others, abouts }: Choices, { words, users }: Known): string[] {
  const { name = id, about, users: isOfUsers, choices = [] } = words.property(id) ?? {};
  const some = all[id] ?? [];
  if (isOfUsers === true && users.length === 0) return [NO_USERS];
  if (some.length === 0) return [`No choices found for ${id}`];
  const named = Map.groupBy(some, (one) => words.choice(id, one));
  const lines = some.map((one) => {
    const known = choices.find((choice) => choice.id === one);
    const fits = known?.types ? ` (only for ${known.types.map((type) => words.subtype(type)).join(', ')})` : '';
    const called = words.choice(id, one);
    const isShared = (named.get(called)?.length ?? 0) > 1; // then only its ID says which one it is
    return {
      said: `${called}${isShared ? ` (${String(one)})` : ''}${fits}`,
      about: known?.about ?? abouts[String(one)],
    };
  });
  const more = others[id];
  const rest = more === undefined ? [] : [`${more} more: --matching WORDS`];
  if (about === undefined && lines.every((line) => line.about === undefined))
    return [`${name}: ${lines.map(({ said }) => said).join(', ')}`, ...rest];
  return [
    `${name}${about === undefined ? '' : `: ${about}`}`,
    ...lines.map((line) => `  ${line.said}${line.about === undefined ? '' : `: ${line.about}`}`),
    ...rest.map((line) => `  ${line}`),
  ];
}

export function choicesText(answer: Choices, { project }: Around): string[] {
  const { filters, groups, sorts, choices, names } = answer;
  const words = new Words(project, names);
  const own = Object.keys(choices);
  if (own.length > 0) return own.flatMap((id) => choiceLines(id, answer, { words, users: project.users }));
  const line = (title: string, ids: readonly string[]) =>
    ids.length > 0 ? [`${title}: ${ids.map((id) => words.property(id)?.name ?? id).join(', ')}`] : [];
  return [...line('Filter by', filters), ...line('Group by', groups), ...line('Sort by', sorts)];
}

type Tools = Given<(typeof calls.tools)['gives']>;
type Validations = Given<(typeof calls.validation)['gives']>;
interface Asked {
  readonly name?: string | undefined;
}

/** What it fits, such as its stages. */
const fitLines = ({ properties }: Tools['tools'][number] | Validations['validations'][number], words: Words) =>
  Object.entries(properties).map(([id, value]) => `${words.property(id)?.name ?? id}: ${words.value(id, value)}`);

const fileLines = ({ files }: Tools['tools'][number] | Validations['validations'][number]) =>
  files.length > 0 ? ['', 'Files', ...files.map((file) => `  ${file}`)] : [];

/** Each in a line, or all there is to know about the one somebody asked for. */
export function toolsText({ tools, names }: Tools, { project }: Around, { name: asked }: Asked): string[] {
  if (tools.length === 0) return ['No tools in this project'];
  if (asked === undefined) return tools.map(({ id, use }) => `${id}: ${use}`);
  return tools.flatMap((tool) => [
    `${tool.id}: ${tool.name}`,
    `Usage: ${['glopper tool', tool.id, ...(tool.args === undefined ? [] : [tool.args])].join(' ')}`,
    ...fitLines(tool, new Words(project, names)),
    '',
    tool.use,
    ...fileLines(tool),
  ]);
}

export function validationText(
  { validations, names }: Validations,
  { project }: Around,
  { name: asked }: Asked,
): string[] {
  if (validations.length === 0) return ['No validations in this project'];
  const needs = (one: Validations['validations'][number]) =>
    `${one.required ? 'required' : 'optional'}, ${decidedBy(one)}${one.evidence ? ', with evidence' : ''}`;
  if (asked === undefined) return validations.map((one) => `${one.id}, ${needs(one)}: ${one.proves}`);
  return validations.flatMap((one) => [
    `${one.id}: ${one.name}`,
    ...(one.evidence ? ['Requires an evidence file'] : []),
    ...fitLines(one, new Words(project, names)),
    '',
    one.proves,
    ...fileLines(one),
  ]);
}

type You = typeof calls.you;

/** The project they are in has a new name at once. */
export const youText = (
  { you }: Given<You['gives']>,
  _around: undefined,
  { name, color, project }: Taken<You>,
): string[] => [
  `You are ${you.name}`,
  ...(name === undefined && color === undefined
    ? []
    : [
        project === undefined
          ? 'Projects where you are already on the team update the next time you edit them.'
          : 'Other projects where you are already on the team update the next time you edit them.',
      ]),
];
