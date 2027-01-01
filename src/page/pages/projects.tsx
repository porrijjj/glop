/** Every project on this computer to go to, and in the app how to open or make another one. */
import { addressOf } from '#page/data/address.ts';
import { useOpening, useProjects } from '#page/data/projects.ts';
import { Button } from '#page/pieces/button.tsx';
import { Failed } from '#page/pieces/notice.tsx';
import { DoesRow, PlaceRow } from '#page/pieces/place-row.tsx';

type Opening = ReturnType<typeof useOpening>;

export const NO_PROJECTS = 'No projects yet.';
const NEW = 'New project';
const OPEN = 'Open project';

/** Why nobody can go to one. */
const WHY_NOT: { readonly [State in ReturnType<typeof useProjects>['projects'][number]['state']]?: string } = {
  missing: 'Folder not found',
  closed: 'Can’t open folder',
};

/** Takes the keyboard to the row after this one, or it would be lost with it. */
function goBeside(button: HTMLElement): void {
  const row = button.parentElement;
  const beside =
    row?.nextElementSibling?.matches('div') === true ? row.nextElementSibling : row?.previousElementSibling;
  beside?.querySelector<HTMLElement>('a, button')?.focus();
}

interface Props {
  /** The one that is open, and where its row leads. */
  open?: { id: string; href: string } | undefined;
}

export function ProjectMenu({ open }: Props) {
  const { projects, takeOff } = useProjects();
  const { choose, pick, ...left } = useOpening();
  const isTwice = (name: string) => projects.filter((one) => one.name === name).length > 1;
  return (
    <div className="max-w-glance">
      {projects.length === 0 && <p className="px-2 py-1 text-soft">{NO_PROJECTS}</p>}
      {projects.map(({ id, name, folder, state }) => {
        const why = WHY_NOT[state];
        const under = [...(why === undefined ? [] : [why]), ...(isTwice(name) ? [folder] : [])];
        const isOpen = id === open?.id;
        return (
          <div key={id} className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <PlaceRow
                name={name}
                under={under.length > 0 ? under.join(': ') : undefined}
                href={why === undefined ? (isOpen ? open.href : addressOf(id)) : undefined}
                isOpen={isOpen}
                onGo={isOpen ? undefined : () => pick(id)}
              />
            </div>
            {!isOpen && (
              <Button
                look="bare"
                icon="close"
                label={`Remove ${name} from the list`}
                onClick={({ currentTarget }) => {
                  goBeside(currentTarget);
                  takeOff({ id, name });
                }}
              />
            )}
          </div>
        );
      })}
      {choose && (
        <>
          <hr className="my-1 border-line" />
          <DoesRow name={NEW} onClick={choose.toMake} />
          <DoesRow name={OPEN} onClick={choose.toOpen} />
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
        <Button look={left.empty ? 'usual' : 'main'} onClick={choose.toMake}>
          {NEW}
        </Button>
        <Button onClick={choose.toOpen}>{OPEN}</Button>
      </div>
      <Left {...left} centered />
    </div>
  );
}

interface LeftProps extends Pick<Opening, 'empty' | 'make' | 'failed'> {
  /** It stands in the middle of a page, and not at the end of a popup. */
  centered?: boolean;
}

/** What came of a folder that somebody chose, when it didn't lead to a project. */
const Left = ({ empty, make, failed, centered = false }: LeftProps) => (
  <>
    {empty && (
      <div className="grid gap-2 px-2 py-1 font-1">
        <output className="wrap-anywhere">{empty.folder} is not a Glopper project yet.</output>
        <span className={centered ? undefined : 'justify-self-end'}>
          <Button look="main" onClick={() => make(empty)}>
            Create project here
          </Button>
        </span>
      </div>
    )}
    {failed !== undefined && (
      <div className="px-2 py-1">
        <Failed why={failed} />
      </div>
    )}
  </>
);
