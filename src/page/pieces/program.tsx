/** In the place of a file that is a program, or that only one opens: the sign of one, and its name where nothing beside it says that. */
import { Icon } from './icon.tsx';
import { smallPlaces } from './thumb.tsx';

interface Props {
  /** Without this it says none. */
  name?: string | undefined;
  /** Where it stands in small. In a row there is only room for the sign. Without this it fills the viewer. */
  place?: keyof typeof smallPlaces;
}

export const Program = ({ name, place }: Props) =>
  place === 'row' ? (
    <Icon name="window" size={2} className="flex icon-2" />
  ) : (
    <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-1">
      <span className="grid h-control-3 w-control-3 flex-none place-items-center">
        <Icon name="window" size={4} className="grid" />
      </span>
      {(place === undefined || smallPlaces[place].isNameless) && <span className="max-w-full cut-short">{name}</span>}
    </span>
  );
