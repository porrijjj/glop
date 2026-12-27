/** In place of what Glopper hasn't answered yet: the shape of what is coming, or why it doesn't come. */
import { useLost } from '#page/data/connection.ts';
import { Room } from '#page/pieces/room.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Section } from '#page/pieces/section.tsx';
import { SkeletonLine, SkeletonBox, Skeleton, SkeletonTitle } from '#page/pieces/skeleton.tsx';

export const NOT_RUNNING = 'Glopper isn’t running. This page will reconnect automatically when Glopper starts.';

interface Props {
  /** What Glopper said isn't there any more. */
  gone?: 'record' | 'part' | 'file' | false;
  /** All of it is something to look at. */
  isPicture?: boolean;
}

export function NoAnswer({ gone = false, isPicture = false }: Props) {
  const lost = useLost();
  if (gone !== false) return <Says>This {gone} is no longer available.</Says>;
  if (lost) return <Says>{NOT_RUNNING}</Says>;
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
