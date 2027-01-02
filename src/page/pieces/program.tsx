/** In the place of a file that only a program opens: the sign of one, and its name where nothing beside it says that. */
import { Icon } from './icon.tsx';
import { smallPlaces } from './thumb.tsx';

interface Props {
  program: string;
  /** Where it stands in small. In a row there is only room for the sign. Without this it fills the viewer. */
  place?: keyof typeof smallPlaces;
}

export const Program = ({ program, place }: Props) =>
  place === 'row' ? (
    <Icon name="window" size={2} className="flex icon-2" />
  ) : (
    <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-1">
      <span className="grid h-control-3 w-control-3 flex-none place-items-center">
        <Icon name="window" size={4} className="grid" />
      </span>
      {(place === undefined || smallPlaces[place].isNameless) && (
        <span className="max-w-full cut-short">{program}</span>
      )}
    </span>
  );
