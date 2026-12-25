/** What is in a tab. For now only the names, until the views are here. */
import { useList, type Group, type Line } from '#page/data/lines.ts';
import { useProject, type Setup } from '#page/data/project.ts';
import { Room } from '#page/pieces/room.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Lines } from '#page/views/lines.tsx';

const heights = { heading: 40, row: 36 };

export function TabView({ page, tab }: { page: string; tab: Setup['pages'][number]['tabs'][number] }) {
  const { setup } = useProject();
  const list = useList({ tab: `${page}/${tab.id}` });
  const { found, error } = list;
  if (!found) return error ? <Says>{error.message}</Says> : null;
  if (found.count === 0) return <Says>Nothing here yet.</Says>;

  const nameOf = ({ value }: Group) => {
    if (!value) return '';
    const choice = String(value.choice);
    const property = setup.properties.find(({ id }) => id === value.property);
    return found.names[choice]?.name ?? property?.choices?.find(({ id }) => id === value.choice)?.name ?? choice;
  };
  return (
    <Room>
      <Lines
        list={list}
        heights={heights}
        heading={(group) => (
          <h3 className="flex min-h-control-3 items-center gap-2 text-4 font-3">
            {nameOf(group)} <span className="text-1 font-1 text-soft">{group.count}</span>
          </h3>
        )}
        row={([line]) => <p className="flex min-h-row items-center border-b border-line">{line && textOf(line)}</p>}
      />
    </Room>
  );
}

const textOf = (line: Line) => ('row' in line ? line.row.name : line.event.says);
