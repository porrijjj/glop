/** Makes everything the cache keeps of an asset from its files. */
import type { FoundAsset } from '#backend/files/look.ts';
import { isDeleted, readAsset } from '#backend/files/read.ts';
import { assetEvents } from './activity/asset.ts';
import { liveEvents } from './activity/live.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { assetItem } from './made/asset.ts';
import { shownIn } from './made/shown.ts';
import { standingOf } from './made/standing.ts';
import { deletedItem, told, unreadable } from './made/unreadable.ts';

export function assetItems(found: FoundAsset, { texts, media, setup, types }: From): Item[] {
  const { value: saved, problems } = readAsset(texts, found);
  texts.doubt(problems);
  if (!saved) return [unreadable(found, { name: undefined, kind: 'assets', problems: told(problems) })];
  if (isDeleted(saved)) return [deletedItem(saved, 'asset')];
  const here = setup.extensionOf(saved.text.type);
  if (saved.folder !== undefined) media.know(shownIn(saved.folder, saved.events, saved.text.fork?.made_from));
  const standing = standingOf(saved, { ...here, setup }, media);
  return [
    assetItem({ value: saved, problems }, standing, { here, setup, media, types }),
    ...assetEvents(saved, { asset: standing.recorded, ever: standing.ever }, here, setup),
    ...liveEvents(saved, standing.asset, here, media),
  ];
}
