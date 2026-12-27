/** Every project on this computer to go to, and in the app how to open or make another one. */
import { addressOf } from '#page/data/address.ts';
import { useOpening, useProjects } from '#page/data/projects.ts';
import { Button } from '#page/pieces/button.tsx';
import { DoesRow, PlaceRow } from './place-row.tsx';

type Opening = ReturnType<typeof useOpening>;

export const NO_PROJECTS = 'No projects yet.';
const NEW = 'New project';
const OPEN = 'Open project';

interface Props {
  /** The one that is open, and where its row leads. */
  open?: { id: string; href: string } | undefined;
}

export function ProjectMenu({ open }: Props) {
  const projects = useProjects();
  const { choose, pick, ...left } = useOpening();
  const isTwice = (name: string) => projects.filter((one) => one.name === name).length > 1;
  return (
    <div className="max-w-glance">
      {projects.length === 0 && <p className="px-2 py-1 text-soft">{NO_PROJECTS}</p>}
      {projects.map(({ id, name, folder, state }) => {
        const isMissing = state === 'missing';
        const under = [...(isMissing ? ['Folder not found'] : []), ...(isTwice(name) ? [folder] : [])];
        const isOpen = id === open?.id;
        return (
          <PlaceRow
            key={id}
            name={name}
            under={under.length > 0 ? under.join(': ') : undefined}
            href={isMissing ? undefined : isOpen ? open.href : addressOf(id)}
            isOpen={isOpen}
            onGo={isOpen ? undefined : () => void pick(id)}
          />
        );
      })}
      {choose && (
        <>
          <hr className="my-1 border-line" />
          <DoesRow name={NEW} onClick={() => void choose.toMake()} />
          <DoesRow name={OPEN} onClick={() => void choose.toOpen()} />
        </>
      )}
      <Left {...left} />
    </div>
  );
}

/** Without a project, both ways to one are buttons in place of a page. Only the app has them. */
export function StartButtons({ opening: { choose, ...left } }: { opening: Opening }) {
  if (!choose) return null;
  return (
    <div className="mx-auto grid max-w-glance gap-4 pb-6 text-center text-2">
      <div className="flex flex-wrap justify-center gap-2">
        <Button look={left.empty ? 'usual' : 'main'} onClick={() => void choose.toMake()}>
          {NEW}
        </Button>
        <Button onClick={() => void choose.toOpen()}>{OPEN}</Button>
      </div>
      <Left {...left} />
    </div>
  );
}

/** What came of a folder that somebody chose, when it didn't lead to a project. */
const Left = ({ empty, make, failed }: Pick<Opening, 'empty' | 'make' | 'failed'>) => (
  <>
    {empty && (
      <div className="grid gap-2 px-2 py-1 font-1">
        <output className="wrap-anywhere">{empty.folder} is not a glopper project yet.</output>
        <span>
          <Button look="main" onClick={() => void make(empty)}>
            Create project here
          </Button>
        </span>
      </div>
    )}
    {failed !== undefined && (
      <p role="alert" className="px-2 py-1 font-1 wrap-anywhere text-red">
        {failed}
      </p>
    )}
  </>
);
