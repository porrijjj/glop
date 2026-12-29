/** Puts what scrolls around it back where it was when this place was left. */
import { use, useLayoutEffect, useState } from 'react';
import { memory, untilLeft } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import { giveRoom } from '#page/pieces/end-room.ts';
import { AcrossContext, RoomContext } from '#page/pieces/room.tsx';

interface Props {
  place: string;
  /** Only how far it is to the side, where the lines in it keep the rest. */
  across?: boolean;
}

export function Kept({ place, across = false }: Props) {
  const { id } = useProject();
  const room = use(across ? AcrossContext : RoomContext);
  // What has to know its width first is drawn a moment later, still before anybody sees it. Until then this is too short to scroll
  const [isWhole, setWhole] = useState(false);
  // oxlint-disable-next-line react/set-state-in-effect -- only once everything else is drawn can this know that it is
  useLayoutEffect(() => setWhole(true), []);
  useLayoutEffect(() => {
    const come = () => {
      const was = memory.scroll.recall(id, place);
      if (was && room) giveRoom(room); // or its end would be a little higher than it was
      if (was) room?.scrollTo(across ? { left: was.left } : was);
    };
    const leave = () => {
      const { scrollLeft: left = 0, scrollTop: top = 0 } = room ?? {};
      if (left > 0 || top > 0) memory.scroll.remember(id, place, { left, top });
      else if (room) memory.scroll.forget(id, place);
    };
    return isWhole ? untilLeft(come, leave) : undefined;
  }, [isWhole, room, id, place, across]);
  return null;
}
