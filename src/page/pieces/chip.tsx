import { Button } from './button.tsx';
import type { MenuRows, Way } from './choices.ts';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';
import { Menu } from './menu.tsx';
import { lower } from '#calls/shapes/lower.ts';

interface Props {
  /** The property it is about. */
  name: string;
  icon?: IconName;
  /** Whether it is about having what is chosen or not. */
  way: Way;
  /** What is chosen, in words. */
  says: string;
  /** Its menu, to choose something else. */
  rows: MenuRows;
  onRemove: () => void;
}

/** A filter that is on. */
export const Chip = ({ name, icon, way, says, rows, onRemove }: Props) => (
  <span className="inline-flex max-w-chip rounded-2 bg-sunk">
    <Menu look="chip" name={name} label={`Edit ${lower(name)} filter: ${way} ${says}`} rows={rows}>
      <span className="truncate font-1">
        {icon !== undefined && <Icon name={icon} className="mr-1 text-soft" />}
        <span className="text-soft">
          {name} {way}
        </span>{' '}
        <strong className="font-2">{says}</strong>
      </span>
    </Menu>
    <span className="flex flex-none text-soft">
      <Button look="chip" icon="close" label={`Remove ${lower(name)} filter`} onClick={onRemove} />
    </span>
  </span>
);
