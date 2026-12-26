/** Every project on this computer to go to, and in the app how to open or make another one. */
import { addressOf } from '#page/data/address.ts';
import { useOpening, useProjects } from '#page/data/projects.ts';
import { Button } from '#page/pieces/button.tsx';
import { PlaceRow } from './place-row.tsx';

type Opening = ReturnType<typeof useOpening>;

interface Props {
  /** The one that is open, and where its row leads. */
  open?: { id: string; href: string };
  pick: Opening['pick'];
}

export function Projects({ open, pick }: Props) {
  const projects = useProjects();
  const isTwice = (name: string) => projects.filter((one) => one.name === name).length > 1;
  return projects.length === 0 ? null : (
    <div>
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
    </div>
  );
}

/** What the menu at the top of the page has in it. */
export function ProjectMenu({ open }: Required<Pick<Props, 'open'>>) {
  const opening = useOpening();
  return (
    <div className="max-w-glance">
      <Projects open={open} pick={opening.pick} />
      {opening.choose && <hr className="my-1 border-line" />}
      <InFolder {...opening} />
    </div>
  );
}

/** One in a folder that somebody chooses, and what came of it. Where the page starts, its buttons are what there is to do. */
export function InFolder({ choose, empty, make, failed, isStart = false }: Opening & { isStart?: boolean }) {
  const inMiddle = isStart ? 'justify-center text-center' : '';
  return (
    <>
      {choose && (
        <div className={`flex flex-wrap ${isStart ? 'gap-2' : 'gap-1'} ${inMiddle}`}>
          <Button look={isStart ? (empty ? 'usual' : 'main') : 'plain'} onClick={() => void choose.toMake()}>
            New project
          </Button>
          <Button look={isStart ? 'usual' : 'plain'} onClick={() => void choose.toOpen()}>
            Open project
          </Button>
        </div>
      )}
      {empty && (
        <div className={`grid gap-2 px-2 py-1 font-1 ${inMiddle}`}>
          <output className="wrap-anywhere">{empty.folder} isn’t a project yet.</output>
          <span>
            <Button look="main" onClick={() => void make(empty)}>
              Make it a project
            </Button>
          </span>
        </div>
      )}
      {failed !== undefined && (
        <p role="alert" className={`px-2 py-1 font-1 wrap-anywhere text-red ${inMiddle}`}>
          {failed}
        </p>
      )}
    </>
  );
}
