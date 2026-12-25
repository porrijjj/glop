/** Lets the type of a file draw it, and gives that everything it needs. */
import { use, useEffect, useEffectEvent, useMemo, type ComponentProps, type ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import type { FileTypeId } from '#calls/shapes/ids.ts';
import type { FileType, Given, Load, Pane } from '#page/pieces/file-type.ts';
import type { Aim } from './aim.ts';
import { Buttons } from './buttons.tsx';
import { FilePane } from './file-place.tsx';
import type { Kept } from './kept.ts';
import { pinsOf, type Talk } from './talk.ts';
import { lookOf } from './types.ts';

interface Props {
  type: FileTypeId;
  file: File;
  kept: Kept;
  load: Load;
  /** Hears what the type found out about the file. */
  learn: (measured: Pane['measured']) => void;
  talk: Talk | undefined;
  aim: Aim;
  buttons: Omit<ComponentProps<typeof Buttons>, 'file' | 'kept' | 'talk' | 'own' | 'canFill'>;
  /** When nobody can show this type here. */
  otherwise: ReactNode;
}

export function OpenFile({ type, otherwise, ...props }: Props) {
  const look = use(lookOf(type));
  return look ? <Drawn look={look} {...props} /> : otherwise;
}

const nothing = (): undefined => {};

type DrawnProps = Omit<Props, 'type' | 'otherwise'> & { look: FileType };

function Drawn({ look, file, kept, load, learn, talk, aim, buttons }: DrawnProps) {
  const pins = useMemo(() => (talk ? pinsOf(talk, aim.chosen) : []), [talk, aim.chosen]);
  const given: Given = {
    files: [file],
    frame: ([pane]) => pane && <FilePane pane={pane} file={file} learn={learn} />,
    pins,
    chosen: aim.chosen,
    choose: aim.choose,
    point: aim.pointing ? aim.point : undefined,
    before: kept.before,
    choices: undefined,
    keepChoices: nothing,
    repeats: false,
    wheel: true,
    load,
    show: nothing,
    shelf: nothing,
    linkTo: nothing,
    near: true,
  };
  // oxlint-disable-next-line react/hooks -- another type is opened anew, so it is always the same one here
  const { view, buttons: own, seen } = look.useFull(given);
  const { whenLeft } = kept;
  const ask = useEffectEvent(() => seen?.());
  useEffect(() => whenLeft(() => ask()), [whenLeft]);
  return (
    <div className="relative min-h-0">
      {view}
      {aim.pointing && <output className="hint">{(aim.missed ? look.missed : undefined) ?? look.hint}</output>}
      <Buttons file={file} kept={kept} talk={talk} {...buttons} own={own} canFill={look.fullScreen === true} />
    </div>
  );
}
