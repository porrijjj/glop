/**
 * The header of a project, and the title of the window. It is the same one while the project is read and after, so nothing in
 * it moves and a menu that is open stays.
 */
import type { ProjectId } from '#calls/shapes/ids.ts';
import type { User } from '#calls/shapes/records.ts';
import { BehindContext, openIn, usePlaceIn } from '#page/data/address.ts';
import type { Setup } from '#page/data/project.ts';
import { Header } from './header.tsx';
import { useHome } from './home.ts';

interface Props {
  id: ProjectId;
  /** What the list of projects calls it. */
  name: string;
  you: User;
  /** None until it is read. */
  setup: Setup | undefined;
}

export const ProjectHeader = (props: Props) => (
  <BehindContext value>
    <Behind {...props} />
  </BehindContext>
);

function Behind({ id, name, you, setup }: Props) {
  const place = usePlaceIn(setup);
  const page = setup && openIn(setup, place).page;
  const its = { id, name: setup?.name ?? name, home: useHome(id, setup) };
  return (
    <>
      <title>{[its.name, page?.name].filter(Boolean).join(', ')}</title>
      <Header
        you={you}
        project={its}
        isComing={!setup}
        {...(setup && { pages: setup.pages, page, notices: setup.notices })}
      />
    </>
  );
}
