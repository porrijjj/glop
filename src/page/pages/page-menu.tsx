/** Which page this is, and the others there are. */
import { toAddress } from '#page/data/address.ts';
import type { Setup } from '#page/data/project.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { PlaceRow } from '#page/pieces/place-row.tsx';
import { HeaderMenu } from './header-menu.tsx';

export type Page = Setup['pages'][number];

/** For a page that names no icon. */
const PLAIN = 'grid';

export const PageMenu = ({ pages, page }: { pages: readonly Page[]; page: Page }) =>
  pages.length > 1 ? (
    <HeaderMenu name={page.name} icon={page.icon ?? PLAIN} does="switch page" label="Pages">
      {pages.map((one) => (
        <PlaceRow
          key={one.id}
          name={one.name}
          icon={one.icon ?? PLAIN}
          href={toAddress({ page: one.id })}
          isOpen={one === page}
        />
      ))}
    </HeaderMenu>
  ) : (
    <span className="flex items-center gap-2 px-2 py-1">
      <Icon name={page.icon ?? PLAIN} />
      <span className="truncate">{page.name}</span>
    </span>
  );
