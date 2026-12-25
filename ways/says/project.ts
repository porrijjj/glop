import type { Given, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around, Project } from './around.ts';
import { Words } from './words.ts';

type Choices = Given<(typeof calls.choices)['gives']>;

const namesOf = (all: readonly { readonly name: string }[]) => all.map(({ name }) => name).join(', ');

/** How it is set up, with the names to use in other commands. */
export function projectText(project: Project): string[] {
  const { name, you, users, pages, properties, extensions, notices } = project;
  const tabs = pages.flatMap((page) => page.tabs.map((tab) => `  ${page.id}/${tab.id}: ${page.name}, ${tab.name}`));
  return [
    name,
    ...(you === null ? [] : [`You are ${you.name}`]),
    ...(users.length > 0 ? [`Users: ${namesOf(users)}`] : []),
    ...(extensions.length > 0 ? [`Extensions: ${namesOf(extensions)}`] : []),
    'Tabs, as in glop find --tab',
    ...tabs,
    'Properties',
    ...properties.map((one) => `  --${one.id}: ${one.name}${one.choices ? ` (${namesOf(one.choices)})` : ''}`),
    ...notices.map((notice) => `Notice: ${notice}`),
  ];
}

export function choicesText({ filters, groups, sorts, choices, names }: Choices, { project }: Around): string[] {
  const words = new Words(project, names);
  const own = Object.entries(choices);
  const all = (ids: readonly string[]) => ids.map((id) => words.property(id)?.name ?? id).join(', ');
  if (own.length > 0)
    return own.map(([id, some]) => `${all([id])}: ${some.map((one) => words.choice(id, one)).join(', ')}`);
  return [`Filter by: ${all(filters)}`, `Group by: ${all(groups)}`, `Sort by: ${all(sorts)}`];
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
  if (tools.length === 0) return ['No area here brings a tool'];
  if (asked === undefined) return tools.map(({ id, use }) => `${id}: ${use}`);
  return tools.flatMap((tool) => [
    `${tool.id}: ${tool.name}`,
    `Run it: ${['glop tool', tool.id, ...(tool.args === undefined ? [] : [tool.args])].join(' ')}`,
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
  if (validations.length === 0) return ['No area here brings a validation'];
  const needs = ({ required, evidence }: Validations['validations'][number]) =>
    `${required ? 'required' : 'optional'}${evidence ? ', with evidence' : ''}`;
  if (asked === undefined) return validations.map((one) => `${one.id}, ${needs(one)}: ${one.proves}`);
  return validations.flatMap((one) => [
    `${one.id}: ${one.name}`,
    ...(one.evidence ? ['A result needs a file that shows it'] : []),
    ...fitLines(one, new Words(project, names)),
    '',
    one.proves,
    ...fileLines(one),
  ]);
}

type You = typeof calls.you;

/** A new name is only for projects they aren't in yet. */
export const youText = (
  { you, skills }: Given<You['gives']>,
  _around: undefined,
  { name, color }: Taken<You>,
): string[] => [
  `You are ${you.name}`,
  ...(name === undefined && color === undefined
    ? []
    : ['Projects whose team you are on already keep the name and color they have for you.']),
  ...skills,
];
