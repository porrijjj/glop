/** In place of what Glopper hasn't answered yet: the shape of what is coming, or why it doesn't come. */
import { useLayoutEffect, useState } from 'react';
import type { Place } from '#page/data/address.ts';
import { useLost } from '#page/data/connection.ts';
import { asLeft, goOn } from '#page/data/left.ts';
import { Room } from '#page/pieces/room.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Section } from '#page/pieces/section.tsx';
import { SkeletonLine, SkeletonBox, Skeleton, SkeletonTitle } from '#page/pieces/skeleton.tsx';

export const LOST = 'Connection lost. Reconnecting…';

interface Props {
  /** What Glopper said isn't there any more. */
  gone?: 'record' | 'part' | 'file' | false;
  /** All of it is something to look at. */
  isPicture?: boolean;
  /** The address without it. */
  without?: ((place: Place) => Place) | undefined;
}

const withoutLast = (place: Place): Place => ({ ...place, over: place.over?.slice(0, -1) });

/** The app doesn't begin with something that is gone since it was closed. */
function Gone({ what, without }: { what: string; without: (place: Place) => Place }) {
  const [left] = useState(asLeft);
  useLayoutEffect(() => {
    if (left !== undefined) goOn(left, without);
  }, [left, without]);
  return left === undefined ? <Says>This {what} is no longer available.</Says> : null;
}

export function NoAnswer({ gone = false, isPicture = false, without = withoutLast }: Props) {
  const lost = useLost();
  if (gone !== false) return <Gone what={gone} without={without} />;
  if (lost) return <Says>{LOST}</Says>;
  if (!isPicture)
    return (
      <Room kind="sections">
        <DetailsComing />
      </Room>
    );
  return (
    <div className="flex min-h-0 flex-1 p-3">
      <Skeleton>
        <SkeletonBox size="size-full" />
      </Skeleton>
    </div>
  );
}

/** The sections of Details. */
export const DetailsComing = () => (
  <Skeleton>
    <Section title={<SkeletonTitle />} first>
      <SkeletonLine length="whole" />
      <SkeletonLine length="whole" />
      <SkeletonLine length="long" />
    </Section>
    <Section title={<SkeletonTitle />} first={false}>
      <SkeletonLine />
      <SkeletonLine />
      <SkeletonLine />
    </Section>
  </Skeleton>
);

/** The title of a record. */
export const TitleComing = () => (
  <span className="title-lines flex w-list max-w-full text-4 leading-1">
    <Skeleton silent>
      <SkeletonLine length="long" />
    </Skeleton>
  </span>
);
