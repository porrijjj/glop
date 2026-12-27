/** The right end of the header: what can be updated, while there is anything, and Settings. */
import type { ProjectId } from '#calls/shapes/ids.ts';
import { settingsAt } from '#page/data/address.ts';
import { Button } from '#page/pieces/button.tsx';
import { SETTINGS } from './popup-title.tsx';
import { Updates } from './update-list.tsx';

export const HeaderEnd = ({ project }: { project: ProjectId | undefined }) => (
  <span className="ml-auto flex flex-none gap-1 text-soft">
    <Updates project={project} />
    <Button
      look="plain"
      icon="gear"
      label={SETTINGS}
      onClick={() => {
        location.hash = settingsAt('general');
      }}
    />
  </span>
);
