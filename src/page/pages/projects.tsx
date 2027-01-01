/** Every project on this computer to go to, and in the app how to open or make another one. */
import { useRef, useState } from 'react';
import { addressOf } from '#page/data/address.ts';
import { type Chosen, useMaking, useOpening, useProjects } from '#page/data/projects.ts';
import { Button } from '#page/pieces/button.tsx';
import { Failed } from '#page/pieces/notice.tsx';
import { DoesRow, PlaceRow } from '#page/pieces/place-row.tsx';
import { Prompt } from '#page/pieces/prompt.tsx';
import { HeaderMenu } from './header-menu.tsx';

export const NO_PROJECTS = 'No projects yet.';
const PROJECTS = 'Projects';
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
  open?: { id: string; name: string; home: string } | undefined;
}

export function ProjectMenu({ open }: Props) {
  const [empty, setEmpty] = useState<Chosen>();
  return (
    <>
      <HeaderMenu name={open?.name ?? PROJECTS} does={open ? 'switch project' : 'select a project'} label={PROJECTS}>
        <Projects open={open} onEmpty={setEmpty} />
      </HeaderMenu>
      {empty && <MakeThere chosen={empty} onClose={() => setEmpty(undefined)} />}
    </>
  );
}

/** Asks whether to make a project in a folder that has none yet. */
function MakeThere({ chosen, onClose }: { chosen: Chosen; onClose: () => void }) {
  const { make, failed } = useMaking(chosen);
  return (
    <Prompt
      title="Not a Glopper project"
      says={`Create a new project in ${chosen.folder}?`}
      isDangerous={false}
      accept="Create project"
      onAccept={make}
      failed={failed}
      onClose={onClose}
    />
  );
}

function Projects({ open, onEmpty }: Props & { onEmpty: (chosen: Chosen) => void }) {
  const { projects, takeOff } = useProjects();
  const menu = useRef<HTMLDivElement>(null);
  const { choose, pick, failed } = useOpening((chosen) => {
    menu.current?.closest<HTMLElement>('[popover]')?.hidePopover(); // first, so its button has the focus to come back to
    onEmpty(chosen);
  });
  const isTwice = (name: string) => projects.filter((one) => one.name === name).length > 1;
  return (
    <div ref={menu} className="max-w-glance">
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
                href={why === undefined ? (isOpen ? open.home : addressOf(id)) : undefined}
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
      {choose && <OtherWays {...choose} />}
      <OpeningFailed why={failed} />
    </div>
  );
}

const OtherWays = ({ toMake, toOpen }: NonNullable<ReturnType<typeof useOpening>['choose']>) => (
  <>
    <hr className="my-1 border-line" />
    <DoesRow name={NEW} onClick={toMake} />
    <DoesRow name={OPEN} onClick={toOpen} />
  </>
);

/** Without a project, both ways to one are buttons in place of a page. Only the app has them. */
export function StartButtons() {
  const [empty, setEmpty] = useState<Chosen>();
  const { choose, failed } = useOpening(setEmpty);
  if (!choose) return null;
  return (
    <div className="mx-auto grid max-w-glance gap-4 pb-6 text-center text-2">
      <div className="flex flex-wrap justify-center gap-2">
        <Button look="main" onClick={choose.toMake}>
          {NEW}
        </Button>
        <Button onClick={choose.toOpen}>{OPEN}</Button>
      </div>
      <OpeningFailed why={failed} />
      {empty && <MakeThere chosen={empty} onClose={() => setEmpty(undefined)} />}
    </div>
  );
}

/** Why a folder that somebody chose could not be opened. */
const OpeningFailed = ({ why }: { why: string | undefined }) =>
  why !== undefined && (
    <div className="px-2 py-1">
      <Failed why={why} />
    </div>
  );
