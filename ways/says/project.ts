import type { Given } from '#calls/call.ts';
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
    ...(you === null ? [] : [`You are ${users.find(({ id }) => id === you)?.name ?? you}`]),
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
