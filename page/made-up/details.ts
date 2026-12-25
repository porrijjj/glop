/** Answers `show` from made-up records. */
import { gathersOf } from './arrange.ts';
import { lantern } from './asset.ts';
import { rowsIn } from './events.ts';
import { namesOf } from './find.ts';
import type { Output } from './server.ts';
import type { Row, World } from './world.ts';

const ABOUT = `Fill the pier and the market so the harbor looks lived in from the first step ashore.

- Group in stacks of **two and three**
- Leave room to walk`;

const file = (name: string, type: string | null): NonNullable<Output<'show'>['files']>[number] => {
  return { path: `files/${name}`, name, type, preview: null, info: { facts: [], sources: [], tools: [] } };
};

const problemsOf = ({ problems }: Row) =>
  problems ? [problems.first, 'shape: files changed after the review'].slice(0, problems.count) : [];

export function detailsOf(world: World, row: Row): Omit<Output<'show'>, 'version'> {
  const { id, about } = row;
  const isFirst = id === 'task-0';
  const sections = world.setup.sections.flatMap(({ id: section, name, tab }) => {
    if (!tab) return [];
    const count = rowsIn(world, gathersOf(world, `${id}/${section}`)).length;
    const lost = isFirst && section === 'assets' ? { lost: ['Rope ladder'] } : {};
    return count > 0 ? [{ id: section, name, count, ...lost }] : [];
  });
  return {
    row,
    path: `records/${id}`,
    ...(isFirst
      ? { about: ABOUT, files: [file('harbor.png', 'image'), file('notes.xyz', null)] }
      : about !== undefined && { about }),
    sections,
    ...(id === 'lantern' && { asset: lantern }),
    problems: problemsOf(row),
    names: namesOf(world, [row], {}),
  };
}

/** The step that lists this file as its own. */
export const stepOf = (path: string) => {
  const its = lantern.steps.find(({ live, files }) => [...live, ...files].some((one) => one.path === path));
  return its && { record: 'lantern', step: its.id };
};
