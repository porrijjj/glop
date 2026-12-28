/** What the cache keeps of work that goes through stages. */
import type { Read, SavedAsset } from '#backend/files/read.ts';
import { assetEvents } from './activity/asset.ts';
import { liveEvents } from './activity/live.ts';
import type { From } from './from.ts';
import type { Item } from './item.ts';
import { assetItem } from './made/asset.ts';
import { shownIn } from './made/shown.ts';
import { standingOf } from './made/standing.ts';

export function assetItems({ value: saved, problems }: Read<SavedAsset>, { media, setup, types }: From): Item[] {
  const here = setup.extensionOf(saved.subtype);
  if (saved.folder !== undefined) media.know(shownIn(saved.folder, saved.events, saved.text.fork?.made_from));
  const standing = standingOf(saved, { ...here, setup }, media);
  return [
    assetItem({ value: saved, problems }, standing, { here, setup, media, types }),
    ...assetEvents(saved, { asset: standing.recorded, ever: standing.ever }, here, setup),
    ...liveEvents(saved, standing, here, media),
  ];
}
