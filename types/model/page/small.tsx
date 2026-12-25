/** A model on a card and in a text. */
import { useEffect, useEffectEvent, useRef, useState, type ComponentProps } from 'react';
import { Absent } from '#page/pieces/absent.tsx';
import { Coming } from '#page/pieces/coming.tsx';
import type { FileType } from '#page/pieces/file-type.ts';
import { useNear } from '#page/pieces/near.ts';
import { Sheet } from './sheet.tsx';
import { Stage } from './stage.ts';
import { useModel } from './use-model.ts';

type AliveProps = ComponentProps<NonNullable<FileType['Alive']>>;

/** It lies in a link over its card. A click opens that, and dragging turns the model. */
export function Moving({ file, load, there }: AliveProps) {
  const [stage] = useState(() => new Stage(1));
  const isThere = useModel({ stage, n: 0, file, load, near: true }) === 'there';
  const tell = useEffectEvent(there);
  useEffect(() => stage.set({ stands: 'alone', wheel: false, repeats: true }), [stage]);
  useEffect(() => {
    if (!isThere) return;
    tell();
    stage.movement.play();
  }, [stage, isThere]);
  return <Sheet stage={stage} n={0} says={`${file.name}, 3D model`} does="opens" className="small-model" />;
}

/** It moves while somebody points at it, and leaves the wheel to the text. */
export function Inline({ file, load }: ComponentProps<FileType['Inline']>) {
  const box = useRef<HTMLDivElement>(null);
  const near = useNear(box);
  const [stage] = useState(() => new Stage(1));
  const state = useModel({ stage, n: 0, file, load, near });
  useEffect(() => stage.set({ stands: 'alone', wheel: false, repeats: true }), [stage]);
  return (
    <div
      ref={box}
      onPointerEnter={() => stage.movement.play()}
      onPointerLeave={stage.movement.pause}
      className="relative aspect-model overflow-hidden rounded-2"
    >
      <Sheet
        stage={stage}
        n={0}
        says={`${file.name}, 3D model. Drag to turn`}
        className="behind-model absolute inset-0 size-full touch-pan-y"
      />
      {state === 'damaged' ? (
        <div className="absolute inset-0">
          <Absent says="Unreadable file" name={file.name} bad />
        </div>
      ) : (
        <Coming
          file={file}
          icon="shapes"
          behind="behind-model"
          loading={state !== 'there'}
          share={state === 'there' ? undefined : state.loaded}
        />
      )}
    </div>
  );
}
