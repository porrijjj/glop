import { Button } from './button.tsx';
import type { MenuRows } from './choices.ts';
import { Icon } from './icon.tsx';
import { Menu } from './menu.tsx';

interface Props {
  /** The property it is about. */
  name: string;
  icon?: string;
  /** What is chosen, in words. */
  says: string;
  /** Its menu, to choose something else. */
  rows: MenuRows;
  onRemove: () => void;
}

/** Inside a sentence. What is written in capitals stays. */
const lower = (name: string) =>
  name.replaceAll(/\S+/gu, (word) => (/[A-Z]{2}/u.test(word) ? word : word.toLowerCase()));

/** A filter that is on. */
export const Chip = ({ name, icon, says, rows, onRemove }: Props) => (
  <span className="inline-flex max-w-chip rounded-2 bg-sunk">
    <Menu look="chip" name={name} label={`Change ${lower(name)} filter`} rows={rows}>
      <span className="truncate font-1">
        {icon !== undefined && <Icon name={icon} className="mr-1 text-soft" />}
        <span className="text-soft">{name}</span> <strong className="font-2">{says}</strong>
      </span>
    </Menu>
    <span className="flex flex-none text-soft">
      <Button look="chip" icon="close" label={`Remove ${lower(name)} filter`} onClick={onRemove} />
    </span>
  </span>
);
